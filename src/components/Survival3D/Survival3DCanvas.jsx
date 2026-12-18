import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  createGrassTexture,
  createConcreteTexture,
  createCrateTexture,
  createContainerTexture,
  createBarrelTexture,
  createFloorTileTexture,
  createSharedAssetLibrary,
  createPlayerRig
} from './proceduralAssets';

// Camera height & south offset per scope for smooth cinematic 3D zoom transitions
const SCOPE_CAMERA = {
  '1x': { height: 540, back: 280 },
  '2x': { height: 740, back: 370 },
  '4x': { height: 1020, back: 490 },
  '8x': { height: 1420, back: 650 }
};

// Local obstacle collision helpers (exact mirror of server physics for zero-lag wall sliding)
function resolveLocalCircleRect(pos, radius, rx, ry, rw, rh) {
  const nearestX = Math.max(rx, Math.min(pos.x, rx + rw));
  const nearestY = Math.max(ry, Math.min(pos.y, ry + rh));
  const distX = pos.x - nearestX;
  const distY = pos.y - nearestY;
  const distSq = distX * distX + distY * distY;
  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.001) {
      const overlap = radius - dist;
      pos.x += (distX / dist) * overlap;
      pos.y += (distY / dist) * overlap;
    } else {
      const leftDist = Math.abs(pos.x - rx);
      const rightDist = Math.abs(pos.x - (rx + rw));
      const topDist = Math.abs(pos.y - ry);
      const bottomDist = Math.abs(pos.y - (ry + rh));
      const minD = Math.min(leftDist, rightDist, topDist, bottomDist);
      if (minD === leftDist) pos.x = rx - radius - 0.5;
      else if (minD === rightDist) pos.x = rx + rw + radius + 0.5;
      else if (minD === topDist) pos.y = ry - radius - 0.5;
      else pos.y = ry + rh + radius + 0.5;
    }
    return true;
  }
  return false;
}

function resolveLocalCircleCircle(pos, radius, cx, cy, cRadius) {
  const dx = pos.x - cx;
  const dy = pos.y - cy;
  const minDist = radius + cRadius;
  const distSq = dx * dx + dy * dy;
  if (distSq < minDist * minDist) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = minDist - dist;
    pos.x += (dx / dist) * overlap;
    pos.y += (dy / dist) * overlap;
    return true;
  }
  return false;
}

function resolveLocalObstacles(pos, radius, obstacles, circularObstacles) {
  for (let pass = 0; pass < 2; pass++) {
    let collided = false;
    if (Array.isArray(obstacles)) {
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ob.type === 'crate') {
          const hpRatio = Math.max(0.15, Math.min(1, (ob.hp / (ob.maxHp || 60))));
          const scale = 0.55 + 0.45 * hpRatio;
          const curW = ob.w * scale;
          const curH = ob.h * scale;
          const curX = ob.x + (ob.w - curW) / 2;
          const curY = ob.y + (ob.h - curH) / 2;
          if (resolveLocalCircleRect(pos, radius, curX, curY, curW, curH)) collided = true;
        } else {
          if (resolveLocalCircleRect(pos, radius, ob.x, ob.y, ob.w, ob.h)) collided = true;
        }
      }
    }
    if (Array.isArray(circularObstacles)) {
      for (let i = 0; i < circularObstacles.length; i++) {
        const cob = circularObstacles[i];
        if (resolveLocalCircleCircle(pos, radius, cob.x, cob.y, cob.radius)) collided = true;
      }
    }
    if (!collided) break;
  }
}

function Survival3DCanvas({
  stateRef: externalStateRef,
  myPlayerId,
  keysDownRef,
  mobileMoveRef,
  onAim,
  onShoot,
  onStopShoot,
  onAction
}) {
  const mountRef = useRef(null);
  const minimapRef = useRef(null);
  const overlayRef = useRef(null);
  const [webglError, setWebglError] = useState(null);

  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;

  const callbacksRef = useRef({ onAim, onShoot, onStopShoot, onAction });
  callbacksRef.current = { onAim, onShoot, onStopShoot, onAction };

  // Anti-zoom exploit keyboard & mousewheel protection
  useEffect(() => {
    const handleKeyZoom = (e) => {
      if ((e.ctrlKey || e.metaKey) && ['-', '=', '+', '_', '0'].includes(e.key)) {
        e.preventDefault();
      }
    };
    const handleWheelZoom = (e) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    window.addEventListener('keydown', handleKeyZoom, { passive: false });
    window.addEventListener('wheel', handleWheelZoom, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyZoom);
      window.removeEventListener('wheel', handleWheelZoom);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // ==================== 1. THREE.JS CORE SETUP (Multi-tier WebGL fallback) ====================
    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false
      });
    } catch (e1) {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          failIfMajorPerformanceCaveat: false
        });
      } catch (e2) {
        console.error('[Survival3D] WebGL initialization failed:', e1, e2);
        setWebglError('Tarayıcınızda WebGL / donanım hızlandırma kapalı görünüyor. Tarayıcı ayarlarından "Donanım hızlandırma"yı açabilir veya Survival 2D modunu oynayabilirsiniz.');
        return;
      }
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x13221a);
    scene.fog = new THREE.FogExp2(0x13221a, 0.00022);

    const initW = container.clientWidth || window.innerWidth || 1280;
    const initH = container.clientHeight || window.innerHeight || 720;

    const camera = new THREE.PerspectiveCamera(42, initW / Math.max(1, initH), 20, 4500);
    camera.position.set(2100, 540, 2380);
    camera.lookAt(2100, 12, 2100);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e) => {
      e.preventDefault();
      console.warn('[Survival3D] WebGL context lost — waiting for restore');
    };
    const handleContextRestored = () => {
      console.log('[Survival3D] WebGL context restored');
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const assetLib = createSharedAssetLibrary();

    // ==================== 2. LIGHTING (Dynamic Moving Sun Shadow Box) ====================
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.75);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 2200;
    const shadowExtent = 780;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Reusable dynamic explosion flash light
    const flashLight = new THREE.PointLight(0xf97316, 0, 420);
    flashLight.position.set(2100, 50, 2100);
    scene.add(flashLight);

    // ==================== 3. SHARED PROCEDURAL TEXTURES & MATERIALS ====================
    const grassTex = createGrassTexture();
    const concreteTex = createConcreteTexture();
    const crateTex = createCrateTexture();
    const barrelTex = createBarrelTexture();
    const floorTex = createFloorTileTexture();

    const containerMaterials = {};
    const getContainerMaterial = (hex) => {
      const key = hex || '#dc2626';
      if (!containerMaterials[key]) {
        containerMaterials[key] = new THREE.MeshStandardMaterial({
          map: createContainerTexture(key),
          roughness: 0.42,
          metalness: 0.55
        });
      }
      return containerMaterials[key];
    };

    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.85,
      metalness: 0.08
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.75,
      metalness: 0.12
    });
    const perimeterMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.2
    });
    const barrelMat = new THREE.MeshStandardMaterial({
      map: barrelTex,
      roughness: 0.42,
      metalness: 0.48
    });
    const barrelCapMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.5,
      metalness: 0.4
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3a17, roughness: 0.92 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, flatShading: true });
    const bushMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.85,
      transparent: true,
      opacity: 0.86
    });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 });

    // Shared 3-tier crate materials (3 materials total instead of 85!)
    const crateMatFull = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.82, color: 0xffffff });
    const crateMatDamaged = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.85, color: 0xc2b2a3 });
    const crateMatCritical = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.9, color: 0x8a7566 });

    // Shared tree canopy materials (4 total instead of 65!)
    const treeCanopyMats = [
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.85, flatShading: true })
    ];
    const treeCanopyFadedMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.85,
      flatShading: true,
      transparent: true,
      opacity: 0.34
    });

    // Shared geometries
    const crateGeo = new THREE.BoxGeometry(1, 1, 1);
    const barrelGeo = new THREE.CylinderGeometry(19, 19, 44, 14);
    const bulletGeo = new THREE.BoxGeometry(18, 3.2, 3.2);
    const particleGeo = new THREE.BoxGeometry(6, 6, 6);
    const grenadeGeo = new THREE.DodecahedronGeometry(6.5, 0);
    const grenadeMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      metalness: 0.3
    });

    // ==================== 4. WORLD GROUPS & OBJECT POOLS ====================
    const staticWorldGroup = new THREE.Group();
    scene.add(staticWorldGroup);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    let builtSessionId = null;
    let builtStaticCount = 0;
    const treeEntries = []; // { x, z, canopyMats }
    const pondRippleMeshes = [];

    const crateMap = new Map(); // id -> { mesh, mat, lastHp, x, z }
    const barrelMap = new Map(); // id -> { mesh, x, z }
    const lootMap = new Map(); // id -> { group, propPivot, labelTex, x, z }
    const playerMap = new Map(); // id -> { rig, x, z, angle }
    const grenadeMap = new Map(); // id -> { group, body, ring, ringMat, x, z, radius }
    const cloudMap = new Map(); // id -> THREE.Group

    // Bullet Mesh Pool (zero per-frame allocations!)
    const BULLET_POOL_SIZE = 120;
    const bulletPool = [];
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const mesh = new THREE.Mesh(bulletGeo, mat);
      mesh.visible = false;
      dynamicGroup.add(mesh);
      bulletPool.push({ mesh, mat });
    }

    // 3D Particle Pool (Wood splinters, explosion sparks, fireballs, shockwaves)
    const particles = [];
    const spawnBurst = (wx, wy, wz, colorHex, count, speed, gravity = 320) => {
      for (let i = 0; i < count; i++) {
        if (particles.length > 160) break;
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.set(wx, wy, wz);
        const a = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.8);
        const s = 0.7 + Math.random() * 0.9;
        mesh.scale.set(s, s, s);
        dynamicGroup.add(mesh);
        particles.push({
          type: 'debris',
          mesh,
          mat,
          vx: Math.cos(a) * spd,
          vy: 70 + Math.random() * 140,
          vz: Math.sin(a) * spd,
          gravity,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9
        });
      }
    };

    const spawnExplosion3D = (wx, wz, radius = 140) => {
      // Expanding fiery sphere
      const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
      const fireMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), fireMat);
      fireMesh.position.set(wx, 18, wz);
      dynamicGroup.add(fireMesh);
      particles.push({
        type: 'fireball',
        mesh: fireMesh,
        mat: fireMat,
        targetScale: radius * 0.72,
        life: 0.45,
        maxLife: 0.45
      });

      // Expanding ground shockwave ring
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 28), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(wx, 3, wz);
      dynamicGroup.add(ringMesh);
      particles.push({
        type: 'shockwave',
        mesh: ringMesh,
        mat: ringMat,
        targetScale: radius,
        life: 0.5,
        maxLife: 0.5
      });

      spawnBurst(wx, 16, wz, 0xfbbf24, 14, 240, 260);
      spawnBurst(wx, 20, wz, 0xef4444, 10, 180, 220);

      // Flash point light at explosion site
      flashLight.position.set(wx, 65, wz);
      flashLight.intensity = 6.5;
    };

    // ==================== 5. 3D SAFE ZONE & GRENADE AIM PREVIEW ====================
    const zoneWallMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const zoneWallMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 240, 64, 1, true),
      zoneWallMat
    );
    zoneWallMesh.position.y = 120;
    zoneWallMesh.visible = false;
    scene.add(zoneWallMesh);

    const zoneEdgeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.992, 1.0, 64),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    zoneEdgeRing.rotation.x = -Math.PI / 2;
    zoneEdgeRing.position.y = 2.2;
    zoneEdgeRing.visible = false;
    scene.add(zoneEdgeRing);

    const zoneTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.992, 1.0, 64),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    zoneTargetRing.rotation.x = -Math.PI / 2;
    zoneTargetRing.position.y = 2.0;
    zoneTargetRing.visible = false;
    scene.add(zoneTargetRing);

    // 3D Grenade Aim Preview (Parabolic arc + 130px red blast ring)
    const grenadePreviewGroup = new THREE.Group();
    grenadePreviewGroup.visible = false;
    scene.add(grenadePreviewGroup);

    const previewBlastDisc = new THREE.Mesh(
      new THREE.CircleGeometry(130, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    previewBlastDisc.rotation.x = -Math.PI / 2;
    previewBlastDisc.position.y = 2.5;
    grenadePreviewGroup.add(previewBlastDisc);

    const previewBlastRing = new THREE.Mesh(
      new THREE.RingGeometry(124, 131, 36),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    previewBlastRing.rotation.x = -Math.PI / 2;
    previewBlastRing.position.y = 2.8;
    grenadePreviewGroup.add(previewBlastRing);

    const previewCenterDot = new THREE.Mesh(
      new THREE.RingGeometry(6, 12, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    previewCenterDot.rotation.x = -Math.PI / 2;
    previewCenterDot.position.y = 3.0;
    grenadePreviewGroup.add(previewCenterDot);

    const arcPoints = [];
    for (let i = 0; i <= 20; i++) arcPoints.push(new THREE.Vector3());
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 })
    );
    arcLine.visible = false;
    scene.add(arcLine);

    // ==================== 6. STATIC MAP BUILDER (RUNS ONCE PER MATCH) ====================
    const clearStaticWorld = () => {
      while (staticWorldGroup.children.length > 0) {
        const child = staticWorldGroup.children[0];
        staticWorldGroup.remove(child);
      }
      treeEntries.length = 0;
      pondRippleMeshes.length = 0;
    };

    const buildStaticWorld = (st) => {
      clearStaticWorld();
      const mapSize = st.mapSize || 4200;

      // Outer dark surrounding abyss floor
      const voidFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(mapSize + 3600, mapSize + 3600),
        new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 1 })
      );
      voidFloor.rotation.x = -Math.PI / 2;
      voidFloor.position.set(mapSize / 2, -2, mapSize / 2);
      staticWorldGroup.add(voidFloor);

      // Main 4200x4200 Tactical Grass Terrain
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(mapSize, mapSize),
        new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.02 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(mapSize / 2, 0, mapSize / 2);
      ground.receiveShadow = true;
      staticWorldGroup.add(ground);

      // Glowing red outer boundary trim
      const borderMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const bThick = 8;
      const bTop = new THREE.Mesh(new THREE.BoxGeometry(mapSize, 6, bThick), borderMat);
      bTop.position.set(mapSize / 2, 3, 0);
      const bBot = new THREE.Mesh(new THREE.BoxGeometry(mapSize, 6, bThick), borderMat);
      bBot.position.set(mapSize / 2, 3, mapSize);
      const bLeft = new THREE.Mesh(new THREE.BoxGeometry(bThick, 6, mapSize), borderMat);
      bLeft.position.set(0, 3, mapSize / 2);
      const bRight = new THREE.Mesh(new THREE.BoxGeometry(bThick, 6, mapSize), borderMat);
      bRight.position.set(mapSize, 3, mapSize / 2);
      staticWorldGroup.add(bTop, bBot, bLeft, bRight);

      // House interior concrete floor slabs (detected from *_top stone walls)
      const houseTops = (st.obstacles || []).filter(ob => ob.type === 'stone' && ob.id?.endsWith('_top'));
      houseTops.forEach(topWall => {
        const sz = topWall.w;
        const slab = new THREE.Mesh(new THREE.PlaneGeometry(sz - 4, sz - 4), floorMat);
        slab.rotation.x = -Math.PI / 2;
        slab.position.set(topWall.x + sz / 2, 0.45, topWall.y + sz / 2);
        slab.receiveShadow = true;
        staticWorldGroup.add(slab);
      });

      // Static Rectangular Obstacles: Walls, Stone Buildings, Bunkers, Shipping Containers
      (st.obstacles || []).forEach(ob => {
        if (ob.type === 'crate') return;

        if (ob.type === 'stone') {
          const isBunkerBlock = ob.w >= 70 && ob.h >= 70;
          const height = isBunkerBlock ? 86 : 72;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(ob.w, height, ob.h), concreteMat);
          mesh.position.set(ob.x + ob.w / 2, height / 2, ob.y + ob.h / 2);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);

          // Architectural top coping cap
          const cap = new THREE.Mesh(new THREE.BoxGeometry(ob.w + 3, 5, ob.h + 3), wallCapMat);
          cap.position.set(ob.x + ob.w / 2, height + 2.5, ob.y + ob.h / 2);
          cap.castShadow = true;
          staticWorldGroup.add(cap);
        } else if (ob.type === 'container') {
          const height = 66;
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(ob.w, height, ob.h),
            getContainerMaterial(ob.color)
          );
          mesh.position.set(ob.x + ob.w / 2, height / 2, ob.y + ob.h / 2);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);
        } else if (ob.type === 'wall') {
          const height = 54;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(ob.w, height, ob.h), perimeterMat);
          mesh.position.set(ob.x + ob.w / 2, height / 2, ob.y + ob.h / 2);
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);
        }
      });

      // Static Circular Obstacles: 3D Pine Trees & Faceted Boulders
      (st.circularObstacles || []).forEach((cob, idx) => {
        if (cob.type === 'barrel') return;

        if (cob.type === 'tree') {
          const treeGroup = new THREE.Group();
          treeGroup.position.set(cob.x, 0, cob.y);

          // Exact-collision solid wooden trunk
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(cob.radius * 0.72, cob.radius * 0.96, 48, 8),
            trunkMat
          );
          trunk.position.y = 24;
          trunk.castShadow = true;
          trunk.receiveShadow = true;
          treeGroup.add(trunk);

          // Multi-tiered stylized pine canopy using shared materials (switches to faded mat when player is near!)
          const canopyR = cob.canopyRadius || 62;
          const solidMat = treeCanopyMats[idx % treeCanopyMats.length];

          const tier1 = new THREE.Mesh(new THREE.ConeGeometry(canopyR * 0.95, 62, 7), solidMat);
          tier1.position.y = 64;
          tier1.rotation.y = (idx * 1.1) % (Math.PI * 2);
          tier1.castShadow = true;
          treeGroup.add(tier1);

          const tier2 = new THREE.Mesh(new THREE.ConeGeometry(canopyR * 0.72, 54, 7), solidMat);
          tier2.position.y = 94;
          tier2.rotation.y = (idx * 2.3) % (Math.PI * 2);
          tier2.castShadow = true;
          treeGroup.add(tier2);

          staticWorldGroup.add(treeGroup);
          treeEntries.push({ x: cob.x, z: cob.y, tier1, tier2, solidMat, isFaded: false });
        } else if (cob.type === 'rock') {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(cob.radius * 1.04, 0), rockMat);
          rock.position.set(cob.x, cob.radius * 0.62, cob.y);
          rock.scale.set(1.0, 0.78, 1.0);
          rock.rotation.set((idx * 0.7) % 3, (idx * 1.3) % 6, (idx * 0.4) % 3);
          rock.castShadow = true;
          rock.receiveShadow = true;
          staticWorldGroup.add(rock);
        }
      });

      // Soft 3D Camouflage Bushes
      (st.bushes || []).forEach((b, idx) => {
        const bg = new THREE.Group();
        bg.position.set(b.x, 0, b.y);
        const mainSphere = new THREE.Mesh(new THREE.DodecahedronGeometry(b.radius * 0.78, 1), bushMat);
        mainSphere.position.y = b.radius * 0.34;
        mainSphere.scale.set(1.15, 0.56, 1.15);
        mainSphere.rotation.y = idx;
        bg.add(mainSphere);
        staticWorldGroup.add(bg);
      });

      // 3D Water Ponds with sandy shore ring + shimmering water + animated ripple
      (st.ponds || []).forEach(pond => {
        const shore = new THREE.Mesh(
          new THREE.CircleGeometry(pond.radius + 16, 36),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.95 })
        );
        shore.rotation.x = -Math.PI / 2;
        shore.position.set(pond.x, 0.3, pond.y);
        shore.receiveShadow = true;
        staticWorldGroup.add(shore);

        const water = new THREE.Mesh(
          new THREE.CircleGeometry(pond.radius, 36),
          new THREE.MeshStandardMaterial({
            color: 0x0284c7,
            emissive: 0x0369a1,
            emissiveIntensity: 0.25,
            roughness: 0.18,
            metalness: 0.35
          })
        );
        water.rotation.x = -Math.PI / 2;
        water.position.set(pond.x, 0.65, pond.y);
        staticWorldGroup.add(water);

        const ripple = new THREE.Mesh(
          new THREE.RingGeometry(pond.radius * 0.48, pond.radius * 0.53, 32),
          new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
        );
        ripple.rotation.x = -Math.PI / 2;
        ripple.position.set(pond.x, 1.0, pond.y);
        staticWorldGroup.add(ripple);
        pondRippleMeshes.push({ mesh: ripple, baseR: pond.radius });
      });
    };

    // ==================== 7. RAYCAST MOUSE AIMING & GRENADE TARGETING ====================
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const mouseNdc = new THREE.Vector2(0, 0);
    const hitPoint = new THREE.Vector3(2100, 0, 2100);
    const localPredicted = { x: 2100, y: 2100, initialized: false, sessionId: null };
    let localAimAngle = 0;

    const updateGroundAimFromClientXY = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const angle = Math.atan2(hitPoint.z - localPredicted.y, hitPoint.x - localPredicted.x);
        localAimAngle = angle;
        callbacksRef.current.onAim?.(angle);
      }
    };

    const handleMouseMove = (e) => {
      updateGroundAimFromClientXY(e.clientX, e.clientY);
    };

    const handleMouseDown = (e) => {
      if (e.button !== 0) return;
      // Ignore clicks on HUD buttons/inputs
      if (e.target !== renderer.domElement) return;
      updateGroundAimFromClientXY(e.clientX, e.clientY);

      const curState = externalStateRef?.current;
      const curMyPlayer = curState?.players?.find(p => p.id === myPlayerIdRef.current);
      if (curMyPlayer?.activeSlot === 'grenade' && (curMyPlayer.grenades || 0) > 0) {
        const dx = hitPoint.x - localPredicted.x;
        const dy = hitPoint.z - localPredicted.y;
        const rawDist = Math.hypot(dx, dy);
        const targetDist = Math.min(550, Math.max(40, rawDist));
        const ang = Math.atan2(dy, dx);
        callbacksRef.current.onAction?.({
          action: 'throw_grenade',
          targetX: localPredicted.x + Math.cos(ang) * targetDist,
          targetY: localPredicted.y + Math.sin(ang) * targetDist
        });
        return;
      }
      callbacksRef.current.onShoot?.();
    };

    const handleMouseUp = (e) => {
      if (e.button === 0) {
        callbacksRef.current.onStopShoot?.();
      }
    };

    const handleContextMenu = (e) => e.preventDefault();

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);

    // Resize handler
    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // ==================== 8. MAIN 60FPS ANIMATION LOOP ====================
    let running = true;
    let animId = null;
    let lastFrameTime = performance.now();
    let lastMinimapTime = 0;
    let prevHp = null;
    let damageFlash = 0;
    let wetUntil = 0;

    const smoothCamTarget = { x: 2100, z: 2100 };
    const smoothCamOffset = { height: 540, back: 280 };

    const drawMinimap = (st, myP, px, py) => {
      const mCanvas = minimapRef.current;
      if (!mCanvas || !st) return;
      const mctx = mCanvas.getContext('2d');
      if (!mctx) return;

      const miniSize = mCanvas.width;
      const mapSize = st.mapSize || 4200;
      const sc = miniSize / mapSize;

      mctx.fillStyle = 'rgba(11, 18, 32, 0.92)';
      mctx.fillRect(0, 0, miniSize, miniSize);

      // Ponds
      if (Array.isArray(st.ponds)) {
        st.ponds.forEach(pond => {
          mctx.beginPath();
          mctx.arc(pond.x * sc, pond.y * sc, Math.max(2, pond.radius * sc), 0, Math.PI * 2);
          mctx.fillStyle = '#0284c7';
          mctx.fill();
        });
      }

      // Buildings, Stone Walls & Containers
      if (Array.isArray(st.obstacles)) {
        st.obstacles.forEach(ob => {
          if (ob.type === 'wall' || ob.type === 'stone' || ob.type === 'container') {
            mctx.fillStyle = ob.type === 'container' ? '#f59e0b' : (ob.type === 'stone' ? '#94a3b8' : '#64748b');
            mctx.fillRect(ob.x * sc, ob.y * sc, Math.max(1.5, ob.w * sc), Math.max(1.5, ob.h * sc));
          }
        });
      }

      // Safe Zone
      if (st.mode === 'battle_royale' && st.zone) {
        const z = st.zone;
        if (z.targetRadius && z.targetRadius < z.currentRadius) {
          mctx.beginPath();
          mctx.setLineDash([4, 4]);
          mctx.arc(z.x * sc, z.y * sc, z.targetRadius * sc, 0, Math.PI * 2);
          mctx.strokeStyle = 'rgba(255,255,255,0.6)';
          mctx.lineWidth = 1;
          mctx.stroke();
          mctx.setLineDash([]);
        }
        mctx.beginPath();
        mctx.arc(z.x * sc, z.y * sc, z.currentRadius * sc, 0, Math.PI * 2);
        mctx.strokeStyle = z.isShrinking ? '#f59e0b' : '#ffffff';
        mctx.lineWidth = 2;
        mctx.stroke();
      }

      // Self dot + radar ping
      if (myP?.isAlive) {
        mctx.beginPath();
        mctx.arc(px * sc, py * sc, 4, 0, Math.PI * 2);
        mctx.fillStyle = '#38bdf8';
        mctx.fill();
        mctx.beginPath();
        mctx.arc(px * sc, py * sc, 7 + Math.sin(Date.now() / 200) * 2, 0, Math.PI * 2);
        mctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        mctx.lineWidth = 1.5;
        mctx.stroke();
      }
    };

    // Build base terrain immediately so there is NEVER a blank black frame before server static sync arrives
    buildStaticWorld({ mapSize: 4200, obstacles: [], circularObstacles: [], bushes: [], ponds: [] });

    // Shared cloud material (1 material for all 12 clouds!)
    const sharedCloudMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 1,
      transparent: true,
      opacity: 0.58,
      depthWrite: false
    });

    let reportedLoopError = false;

    const animate = (frameNow) => {
      if (!running) return;
      animId = requestAnimationFrame(animate);

      try {
      const dt = Math.min(0.05, Math.max(0.004, (frameNow - lastFrameTime) / 1000));
      lastFrameTime = frameNow;
      const dtScale = dt / 0.04;
      const nowMs = Date.now();

      const curState = externalStateRef?.current;
      if (!curState) {
        renderer.render(scene, camera);
        return;
      }

      const mapSize = curState.mapSize || 4200;
      const curMyId = myPlayerIdRef.current;
      const myPlayer = curState.players?.find(p => p.id === curMyId);

      // Build static 3D world once per session once obstacles arrive
      const staticObsCount = (curState.obstacles || []).filter(o => o.type !== 'crate').length;
      if (curState.sessionId !== builtSessionId || (builtStaticCount === 0 && staticObsCount > 0)) {
        builtSessionId = curState.sessionId || 'default';
        builtStaticCount = staticObsCount;
        buildStaticWorld(curState);
      }

      // ---- A. Client-Side Movement Prediction & Local Sliding for Self ----
      let localInWater = false;
      if (Array.isArray(curState.ponds)) {
        for (const pond of curState.ponds) {
          const dx = localPredicted.x - pond.x;
          const dy = localPredicted.y - pond.y;
          if (dx * dx + dy * dy < (pond.radius + 6) * (pond.radius + 6)) {
            localInWater = true;
            break;
          }
        }
      }
      if (localInWater) wetUntil = nowMs + 4000;
      const localIsWet = localInWater || (wetUntil > nowMs) || Boolean(myPlayer?.isWet);
      const inWaterFinal = localInWater || Boolean(myPlayer?.inWater);

      if (myPlayer) {
        const sessionChanged = curState.sessionId && localPredicted.sessionId !== curState.sessionId;
        if (!localPredicted.initialized || sessionChanged) {
          localPredicted.x = myPlayer.x;
          localPredicted.y = myPlayer.y;
          localPredicted.initialized = true;
          localPredicted.sessionId = curState.sessionId || null;
          smoothCamTarget.x = myPlayer.x;
          smoothCamTarget.z = myPlayer.y;
        } else {
          let mx = 0;
          let my = 0;
          if (myPlayer.isAlive) {
            const keys = keysDownRef?.current;
            if (keys) {
              if (keys.w) my -= 1;
              if (keys.s) my += 1;
              if (keys.a) mx -= 1;
              if (keys.d) mx += 1;
            }
            if (mx === 0 && my === 0 && mobileMoveRef?.current) {
              mx = mobileMoveRef.current.x || 0;
              my = mobileMoveRef.current.y || 0;
            }
          }

          const isMovingLocally = mx !== 0 || my !== 0;
          if (isMovingLocally) {
            const len = Math.hypot(mx, my) || 1;
            let speedMultiplier = inWaterFinal ? 0.55 : (localIsWet ? 0.75 : 1.0);
            if ((myPlayer.boost || 0) > 0) speedMultiplier += ((myPlayer.boost || 0) / 100) * 0.3;
            const step = 6.8 * speedMultiplier * dtScale;
            const pRadius = myPlayer.radius || 20;

            localPredicted.x = Math.max(pRadius, Math.min(mapSize - pRadius, localPredicted.x + (mx / len) * step));
            resolveLocalObstacles(localPredicted, pRadius, curState.obstacles, curState.circularObstacles);

            localPredicted.y = Math.max(pRadius, Math.min(mapSize - pRadius, localPredicted.y + (my / len) * step));
            resolveLocalObstacles(localPredicted, pRadius, curState.obstacles, curState.circularObstacles);
          }

          const dx = myPlayer.x - localPredicted.x;
          const dy = myPlayer.y - localPredicted.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 220) {
            localPredicted.x = myPlayer.x;
            localPredicted.y = myPlayer.y;
          } else if (dist > 1.5) {
            const pullRate = isMovingLocally ? 7.5 : 16.0;
            const alpha = 1 - Math.exp(-pullRate * dt);
            localPredicted.x += dx * alpha;
            localPredicted.y += dy * alpha;
          }
        }

        if (prevHp !== null && myPlayer.hp < prevHp - 0.5) {
          damageFlash = Math.min(0.75, 0.35 + (prevHp - myPlayer.hp) * 0.02);
        }
        prevHp = myPlayer.hp;
      }

      // ---- B. Smooth 3D Camera & Scope Zoom Transition ----
      const camAlpha = 1 - Math.exp(-15 * dt);
      smoothCamTarget.x += (localPredicted.x - smoothCamTarget.x) * camAlpha;
      smoothCamTarget.z += (localPredicted.y - smoothCamTarget.z) * camAlpha;

      const scopeCfg = SCOPE_CAMERA[myPlayer?.scope || '1x'] || SCOPE_CAMERA['1x'];
      const zoomAlpha = 1 - Math.exp(-4.5 * dt);
      smoothCamOffset.height += (scopeCfg.height - smoothCamOffset.height) * zoomAlpha;
      smoothCamOffset.back += (scopeCfg.back - smoothCamOffset.back) * zoomAlpha;

      camera.position.set(
        smoothCamTarget.x,
        smoothCamOffset.height,
        smoothCamTarget.z + smoothCamOffset.back
      );
      camera.lookAt(smoothCamTarget.x, 12, smoothCamTarget.z);

      // Keep sunlight shadow frustum locked onto player for ultra-crisp shadows everywhere!
      sunLight.position.set(smoothCamTarget.x + 360, 720, smoothCamTarget.z + 280);
      sunLight.target.position.set(smoothCamTarget.x, 0, smoothCamTarget.z);

      // Fade tree canopies near local player using shared faded material (zero extra shader compilations!)
      for (let i = 0; i < treeEntries.length; i++) {
        const tr = treeEntries[i];
        const dSq = (tr.x - localPredicted.x) ** 2 + (tr.z - localPredicted.y) ** 2;
        const shouldFade = dSq < 95 * 95;
        if (shouldFade !== tr.isFaded) {
          tr.isFaded = shouldFade;
          const m = shouldFade ? treeCanopyFadedMat : tr.solidMat;
          tr.tier1.material = m;
          tr.tier2.material = m;
        }
      }

      // Animate pond water ripples
      const rippleWave = 0.85 + Math.sin(frameNow * 0.0025) * 0.18;
      for (let i = 0; i < pondRippleMeshes.length; i++) {
        pondRippleMeshes[i].mesh.scale.set(rippleWave, rippleWave, 1);
      }

      // ---- C. Sync Dynamic Wooden Crates (3 shared materials instead of 85!) ----
      const activeCrateIds = new Set();
      (curState.obstacles || []).forEach(ob => {
        if (ob.type !== 'crate') return;
        activeCrateIds.add(ob.id);
        const hpRatio = Math.max(0.15, Math.min(1, ob.hp / (ob.maxHp || 60)));
        const scale = 0.55 + 0.45 * hpRatio;
        const cx = ob.x + ob.w / 2;
        const cz = ob.y + ob.h / 2;

        let entry = crateMap.get(ob.id);
        if (!entry) {
          const mesh = new THREE.Mesh(crateGeo, crateMatFull);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          dynamicGroup.add(mesh);
          entry = { mesh, lastHp: ob.hp, x: cx, z: cz };
          crateMap.set(ob.id, entry);
        }

        if (ob.hp < entry.lastHp) {
          spawnBurst(cx, 24, cz, 0xb45309, 7, 130);
          entry.lastHp = ob.hp;
        }
        const h = 44 * scale;
        entry.mesh.scale.set(ob.w * scale, h, ob.h * scale);
        entry.mesh.position.set(cx, h / 2, cz);
        entry.mesh.material = hpRatio > 0.7 ? crateMatFull : (hpRatio > 0.35 ? crateMatDamaged : crateMatCritical);
      });
      for (const [id, entry] of crateMap.entries()) {
        if (!activeCrateIds.has(id)) {
          spawnBurst(entry.x, 22, entry.z, 0xd97706, 14, 190);
          dynamicGroup.remove(entry.mesh);
          crateMap.delete(id);
        }
      }

      // ---- D. Sync Dynamic Explosive Barrels ----
      const activeBarrelIds = new Set();
      (curState.circularObstacles || []).forEach(cob => {
        if (cob.type !== 'barrel') return;
        activeBarrelIds.add(cob.id);
        if (!barrelMap.has(cob.id)) {
          const mesh = new THREE.Mesh(barrelGeo, [barrelMat, barrelCapMat, barrelCapMat]);
          mesh.position.set(cob.x, 22, cob.y);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          dynamicGroup.add(mesh);
          barrelMap.set(cob.id, { mesh, x: cob.x, z: cob.y });
        }
      });
      for (const [id, entry] of barrelMap.entries()) {
        if (!activeBarrelIds.has(id)) {
          spawnExplosion3D(entry.x, entry.z, 160);
          dynamicGroup.remove(entry.mesh);
          barrelMap.delete(id);
        }
      }

      // ---- E. Sync 3D Ground Loot ----
      const activeLootIds = new Set();
      const lootBob = Math.sin(frameNow * 0.004) * 3.2;
      (curState.loot || []).forEach(item => {
        activeLootIds.add(item.id);
        let entry = lootMap.get(item.id);
        if (!entry) {
          const created = assetLib.createLootMesh(item);
          created.group.position.set(item.x, 0, item.y);
          dynamicGroup.add(created.group);
          entry = { ...created, x: item.x, z: item.y };
          lootMap.set(item.id, entry);
        }
        // Only animate loot within nearby camera radius for performance
        const dSq = (entry.x - smoothCamTarget.x) ** 2 + (entry.z - smoothCamTarget.z) ** 2;
        if (dSq < 1500 * 1500) {
          entry.group.visible = true;
          entry.propPivot.position.y = 14 + lootBob;
          entry.propPivot.rotation.y += 1.6 * dt;
        } else {
          entry.group.visible = false;
        }
      });
      for (const [id, entry] of lootMap.entries()) {
        if (!activeLootIds.has(id)) {
          dynamicGroup.remove(entry.group);
          lootMap.delete(id);
        }
      }

      // ---- F. Sync 3D Tactical Players ----
      const activePlayerIds = new Set();
      (curState.players || []).forEach(p => {
        activePlayerIds.add(p.id);
        const isSelf = p.id === curMyId;
        let entry = playerMap.get(p.id);
        if (!entry) {
          const rig = createPlayerRig(p, isSelf, assetLib);
          dynamicGroup.add(rig.root);
          entry = { rig, x: p.x, z: p.y, angle: p.angle || 0 };
          playerMap.set(p.id, entry);
        }

        const rig = entry.rig;
        if (!p.isAlive) {
          rig.root.visible = false;
          return;
        }

        if (isSelf) {
          entry.x = localPredicted.x;
          entry.z = localPredicted.y;
          entry.angle = localAimAngle;
        } else {
          const oAlpha = 1 - Math.exp(-16 * dt);
          entry.x += (p.x - entry.x) * oAlpha;
          entry.z += (p.y - entry.z) * oAlpha;
          let diff = (p.angle || 0) - entry.angle;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          entry.angle += diff * oAlpha;
        }

        // Stealth check (bushes & drifting clouds)
        let insideBush = false;
        if (Array.isArray(curState.bushes)) {
          for (const b of curState.bushes) {
            if ((entry.x - b.x) ** 2 + (entry.z - b.y) ** 2 < b.radius * b.radius) {
              insideBush = true;
              break;
            }
          }
        }
        const concealed = insideBush || Boolean(p.inCloud);
        if (concealed && !isSelf && !p.isShooting) {
          rig.root.visible = false;
          return;
        }
        rig.root.visible = true;

        const targetAlpha = (concealed && isSelf) ? 0.45 : 1.0;
        for (let m = 0; m < rig.stealthMaterials.length; m++) {
          rig.stealthMaterials[m].opacity = targetAlpha;
        }

        // Position & Heading (Server angle maps directly to Three.js rotation.y = -angle)
        rig.root.position.set(entry.x, 0, entry.z);
        rig.bodyPivot.rotation.y = -entry.angle;

        // Walking stride animation
        const moved = Math.hypot(entry.x - rig.prevX, entry.z - rig.prevZ);
        rig.prevX = entry.x;
        rig.prevZ = entry.z;
        if (moved > 0.25) {
          rig.walkPhase += moved * 0.22;
          const swing = Math.sin(rig.walkPhase) * 6;
          rig.leftFoot.position.x = swing;
          rig.rightFoot.position.x = -swing;
          rig.bodyPivot.position.y = Math.abs(Math.sin(rig.walkPhase)) * 2.5;
        } else {
          rig.leftFoot.position.x *= 0.8;
          rig.rightFoot.position.x *= 0.8;
          rig.bodyPivot.position.y *= 0.8;
        }

        // Armor Vest & Helmet visuals
        if ((p.vestLevel || 0) > 0) {
          rig.vestMesh.visible = true;
          rig.vestMat.color.setHex(p.vestLevel === 3 ? 0xf59e0b : p.vestLevel === 2 ? 0x38bdf8 : 0x475569);
        } else {
          rig.vestMesh.visible = false;
        }
        if ((p.helmetLevel || 0) > 0) {
          rig.helmetMesh.visible = true;
          rig.helmetMat.color.setHex(p.helmetLevel === 3 ? 0xf59e0b : p.helmetLevel === 2 ? 0x38bdf8 : 0x64748b);
        } else {
          rig.helmetMesh.visible = false;
        }

        // Active Weapon / Grenade / Punching Hands
        const activeW = p.weapons ? p.weapons[p.activeSlot] : null;
        const activeKey = p.activeSlot === 'grenade' ? 'grenade' : (activeW && !activeW.isMelee ? activeW.id : null);
        Object.entries(rig.weaponMeshes).forEach(([k, mesh]) => {
          mesh.visible = k === activeKey;
        });

        if (!activeKey) {
          // Melee fists lunge animation
          const punchPush = p.isPunching ? 12 : 0;
          rig.rightHand.position.set(14 + (p.lastMeleePunchHand === 1 ? punchPush : 0), 21, 13);
          rig.leftHand.position.set(14 + (p.lastMeleePunchHand === -1 ? punchPush : 0), 21, -13);
        } else {
          rig.rightHand.position.set(15, 20, 8);
          rig.leftHand.position.set(22, 20, -4);
        }

        // Rings (Invulnerable, Reload, Water)
        rig.shieldRing.visible = Boolean(p.isInvulnerable);
        if (rig.shieldRing.visible) rig.shieldRing.rotation.z += 2.5 * dt;

        const isReloading = Boolean(activeW?.isReloading && activeW.reloadEndTime > nowMs);
        rig.reloadRing.visible = isReloading;
        if (isReloading) {
          const s = 0.92 + Math.sin(frameNow * 0.012) * 0.1;
          rig.reloadRing.scale.set(s, s, 1);
        }

        rig.waterRing.visible = Boolean((isSelf && inWaterFinal) || p.inWater);
        if (rig.waterRing.visible) {
          const ws = 0.9 + Math.sin(frameNow * 0.008) * 0.15;
          rig.waterRing.scale.set(ws, ws, 1);
        }

        // Update HP Nameplate only when HP integer changes (zero canvas redraw waste!)
        const hpBucket = Math.round((p.hp / Math.max(1, p.maxHp)) * 50);
        if (hpBucket !== rig.nameplate.lastHpBucket) {
          rig.nameplate.lastHpBucket = hpBucket;
          rig.nameplate.draw(p.hp / Math.max(1, p.maxHp), `${p.avatar || ''} ${p.name}`);
        }
      });
      for (const [id, entry] of playerMap.entries()) {
        if (!activePlayerIds.has(id)) {
          dynamicGroup.remove(entry.rig.root);
          entry.rig.nameplate.texture.dispose();
          playerMap.delete(id);
        }
      }

      // ---- G. Sync Pooled 3D Bullets ----
      const bullets = curState.bullets || [];
      for (let i = 0; i < BULLET_POOL_SIZE; i++) {
        const slot = bulletPool[i];
        if (i < bullets.length) {
          const b = bullets[i];
          slot.mesh.visible = true;
          slot.mesh.position.set(b.x, 22, b.y);
          slot.mesh.rotation.y = -Math.atan2(b.vy, b.vx);
          slot.mat.color.set(b.hasRicocheted ? '#fef08a' : (b.color || '#fef08a'));
        } else {
          slot.mesh.visible = false;
        }
      }

      // ---- H. Sync Thrown 3D Parabolic Grenades ----
      const activeGrenadeIds = new Set();
      (curState.thrownGrenades || []).forEach(g => {
        activeGrenadeIds.add(g.id);
        let entry = grenadeMap.get(g.id);
        if (!entry) {
          const gg = new THREE.Group();
          const body = new THREE.Mesh(grenadeGeo, grenadeMat);
          body.castShadow = true;
          gg.add(body);

          const r = g.radius || 130;
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xef4444,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.4
          });
          const ring = new THREE.Mesh(new THREE.RingGeometry(r - 6, r, 36), ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 2.4;
          gg.add(ring);

          const fill = new THREE.Mesh(
            new THREE.CircleGeometry(r, 32),
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
          );
          fill.rotation.x = -Math.PI / 2;
          fill.position.y = 2.1;
          gg.add(fill);

          dynamicGroup.add(gg);
          entry = { group: gg, body, ring, ringMat, fill, x: g.x, z: g.y, radius: r };
          grenadeMap.set(g.id, entry);
        }

        entry.x = g.x;
        entry.z = g.y;
        entry.group.position.set(g.x, 0, g.y);

        let arcY = 7;
        const landed = g.isLanded || (g.landTime && nowMs >= g.landTime);
        if (!landed && g.landTime) {
          const dur = Math.max(1, g.landTime - g.startTime);
          const t = Math.min(1, Math.max(0, (nowMs - g.startTime) / dur));
          arcY = 8 + Math.sin(t * Math.PI) * 105;
        }
        entry.body.position.y = arcY;
        entry.body.rotation.x += 9 * dt;
        entry.body.rotation.z += 7 * dt;

        entry.ring.visible = landed;
        entry.fill.visible = landed;
        if (landed) {
          const rem = Math.max(0, (g.fuseEndTime || nowMs) - nowMs);
          const pulse = (Math.sin(nowMs / (rem < 800 ? 45 : 110)) + 1) / 2;
          entry.ringMat.opacity = 0.45 + pulse * 0.5;
        }
      });
      for (const [id, entry] of grenadeMap.entries()) {
        if (!activeGrenadeIds.has(id)) {
          spawnExplosion3D(entry.x, entry.z, entry.radius || 130);
          dynamicGroup.remove(entry.group);
          entry.ringMat.dispose();
          grenadeMap.delete(id);
        }
      }

      // ---- I. 3D Grenade Aim Preview when holding grenade ----
      const showGrenadeAim = Boolean(myPlayer?.isAlive && myPlayer.activeSlot === 'grenade' && (myPlayer.grenades || 0) > 0);
      grenadePreviewGroup.visible = showGrenadeAim;
      arcLine.visible = showGrenadeAim;
      if (showGrenadeAim) {
        const dx = hitPoint.x - localPredicted.x;
        const dz = hitPoint.z - localPredicted.y;
        const dist = Math.min(550, Math.max(40, Math.hypot(dx, dz)));
        const ang = Math.atan2(dz, dx);
        const tx = localPredicted.x + Math.cos(ang) * dist;
        const tz = localPredicted.y + Math.sin(ang) * dist;
        grenadePreviewGroup.position.set(tx, 0, tz);

        const posAttr = arcGeo.attributes.position;
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          const ax = localPredicted.x + (tx - localPredicted.x) * t;
          const az = localPredicted.y + (tz - localPredicted.y) * t;
          const ay = 16 + Math.sin(t * Math.PI) * 95;
          posAttr.setXYZ(i, ax, ay, az);
        }
        posAttr.needsUpdate = true;
      }

      // ---- J. Sync 3D Volumetric Drifting Clouds ----
      (curState.clouds || []).forEach(c => {
        let cg = cloudMap.get(c.id);
        if (!cg) {
          cg = new THREE.Group();
          const puffs = [
            { x: 0, y: 0, z: 0, r: 0.62 },
            { x: -0.42, y: -4, z: -0.22, r: 0.48 },
            { x: 0.4, y: -3, z: -0.25, r: 0.45 },
            { x: -0.24, y: -5, z: 0.36, r: 0.5 },
            { x: 0.36, y: -4, z: 0.28, r: 0.44 }
          ];
          puffs.forEach(pf => {
            const m = new THREE.Mesh(new THREE.DodecahedronGeometry(c.radius * pf.r, 1), sharedCloudMat);
            m.position.set(c.radius * pf.x, pf.y, c.radius * pf.z);
            m.scale.set(1.1, 0.36, 1.1);
            cg.add(m);
          });
          dynamicGroup.add(cg);
          cloudMap.set(c.id, cg);
        }
        cg.position.set(c.x, 148, c.y);
      });

      // ---- K. Sync 3D Toxic Red Safe Zone Wall ----
      if (curState.mode === 'battle_royale' && curState.zone) {
        const z = curState.zone;
        const r = Math.max(10, z.currentRadius);
        zoneWallMesh.visible = true;
        zoneWallMesh.position.set(z.x, 120, z.y);
        zoneWallMesh.scale.set(r, 1, r);
        zoneWallMat.opacity = 0.20 + (Math.sin(frameNow * 0.005) + 1) * 0.06;

        zoneEdgeRing.visible = true;
        zoneEdgeRing.position.set(z.x, 2.2, z.y);
        zoneEdgeRing.scale.set(r, r, 1);

        if (z.targetRadius && z.targetRadius < z.currentRadius) {
          zoneTargetRing.visible = true;
          zoneTargetRing.position.set(z.x, 2.0, z.y);
          zoneTargetRing.scale.set(z.targetRadius, z.targetRadius, 1);
        } else {
          zoneTargetRing.visible = false;
        }
      } else {
        zoneWallMesh.visible = false;
        zoneEdgeRing.visible = false;
        zoneTargetRing.visible = false;
      }

      // ---- L. Update 3D Particles & Explosion Flash Light ----
      if (flashLight.intensity > 0.05) {
        flashLight.intensity *= Math.exp(-9 * dt);
      } else {
        flashLight.intensity = 0;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          dynamicGroup.remove(pt.mesh);
          pt.mat.dispose();
          if (pt.type !== 'debris') pt.mesh.geometry.dispose();
          particles.splice(i, 1);
          continue;
        }
        const ratio = pt.life / pt.maxLife;
        if (pt.type === 'debris') {
          pt.vy -= pt.gravity * dt;
          pt.mesh.position.x += pt.vx * dt;
          pt.mesh.position.y = Math.max(2, pt.mesh.position.y + pt.vy * dt);
          pt.mesh.position.z += pt.vz * dt;
          pt.mesh.rotation.x += 8 * dt;
          pt.mesh.rotation.y += 6 * dt;
          pt.mat.opacity = ratio;
        } else if (pt.type === 'fireball') {
          const s = pt.targetScale * (1.15 - ratio * 0.85);
          pt.mesh.scale.set(s, s * 0.85, s);
          pt.mat.opacity = ratio * 0.85;
        } else if (pt.type === 'shockwave') {
          const s = pt.targetScale * (1.05 - ratio * 0.9);
          pt.mesh.scale.set(s, s, 1);
          pt.mat.opacity = ratio * 0.9;
        }
      }

      // ---- M. Lightweight CSS Vignette Overlays (Damage, Wet, Cloud, Gas) ----
      if (overlayRef.current) {
        let shadow = '';
        if (damageFlash > 0.01) {
          shadow = `inset 0 0 130px rgba(220, 38, 38, ${damageFlash.toFixed(2)})`;
          damageFlash = Math.max(0, damageFlash - 1.4 * dt);
        } else if (curState.mode === 'battle_royale' && curState.zone && myPlayer?.isAlive &&
          Math.hypot(localPredicted.x - curState.zone.x, localPredicted.y - curState.zone.y) > curState.zone.currentRadius) {
          const p = 0.45 + (Math.sin(frameNow * 0.007) + 1) * 0.15;
          shadow = `inset 0 0 140px rgba(220, 38, 38, ${p.toFixed(2)})`;
        } else if (myPlayer?.isAlive && myPlayer.hp <= 40) {
          const p = 0.3 + (Math.sin(frameNow * 0.006) + 1) * 0.18;
          shadow = `inset 0 0 110px rgba(185, 28, 28, ${p.toFixed(2)})`;
        } else if (localIsWet) {
          shadow = `inset 0 0 120px rgba(2, 132, 199, ${inWaterFinal ? '0.45' : '0.25'})`;
        } else if (myPlayer?.inCloud) {
          shadow = 'inset 0 0 140px rgba(203, 213, 225, 0.55)';
        }
        overlayRef.current.style.boxShadow = shadow;
      }

      // ---- N. Throttled 2D Minimap Redraw (~14Hz) ----
      if (frameNow - lastMinimapTime > 70) {
        lastMinimapTime = frameNow;
        drawMinimap(curState, myPlayer, localPredicted.x, localPredicted.y);
      }

      renderer.render(scene, camera);
      } catch (err) {
        if (!reportedLoopError) {
          reportedLoopError = true;
          console.error('[Survival3D] Render frame error:', err);
          setWebglError(`3D grafik hatası: ${err?.message || 'Bilinmeyen hata'}`);
        }
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      running = false;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      // Dispose GPU resources cleanly
      assetLib.dispose();
      grassTex.dispose();
      concreteTex.dispose();
      crateTex.dispose();
      barrelTex.dispose();
      floorTex.dispose();
      crateMatFull.dispose();
      crateMatDamaged.dispose();
      crateMatCritical.dispose();
      treeCanopyMats.forEach(m => m.dispose());
      treeCanopyFadedMat.dispose();
      sharedCloudMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [externalStateRef, keysDownRef, mobileMoveRef]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 select-none cursor-crosshair">
      {/* Three.js WebGL Mount */}
      <div ref={mountRef} className="relative w-full h-full" />

      {/* Helpful WebGL Error Banner (never leaves a silent black screen) */}
      {webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-6 pointer-events-auto bg-slate-950/85 backdrop-blur-sm">
          <div className="max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center shadow-2xl">
            <div className="text-3xl mb-2">⚠️</div>
            <h3 className="font-heading font-black text-base text-white mb-2">3D Görüntü Başlatılamadı</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}

      {/* Lightweight GPU-free Vignette Overlay (Damage / Wet / Fog / Gas) */}
      <div
        ref={overlayRef}
        className="pointer-events-none fixed inset-0 z-10 transition-shadow duration-75"
      />

      {/* Tactical 2D Minimap Overlay (Top Right) */}
      <div className="pointer-events-none fixed top-4 right-4 z-20 rounded-xl overflow-hidden border-2 border-white/30 shadow-2xl bg-slate-950/85">
        <canvas ref={minimapRef} width={140} height={140} className="block" />
        <div className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/85 text-[9px] font-black tracking-wider text-cyan-300 border border-cyan-500/40">
          3D RADAR
        </div>
      </div>
    </div>
  );
}

export default React.memo(Survival3DCanvas);
