import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createGrassTexture,
  createConcreteTexture,
  createCrateTexture,
  createContainerTexture,
  createBarrelTexture,
  createFloorTileTexture,
  createRoadTexture,
  createAsphaltTexture,
  createSurfaceDetailMaps,
  createSoftCloudTextures,
  createDisplacedGeometry,
  createGrassTuftGeometry,
  createDetailedCrateMesh,
  createDetailedBarrelMesh,
  getSharedMicroNoiseTexture,
  createSharedAssetLibrary,
  createPlayerRig,
  createScooterMesh,
  createAirdropMesh,
  createJumpPadMesh,
  createMissileMesh
} from './proceduralAssets';
import { survival3DSfx } from './soundEffects';
import { buildAllLandmarks3D, updateLandmarks3D, disposeLandmarks3D } from './landmarks3D';
import { getSurvivalThemePalette } from './survivalThemes';
import { createWaterShaderMaterial } from './waterShader';

// Camera height & south offset per scope for smooth cinematic 3D zoom transitions
const SCOPE_CAMERA = {
  '1x': { height: 530, back: 295 },
  '2x': { height: 730, back: 385 },
  '4x': { height: 1010, back: 505 },
  '8x': { height: 1410, back: 670 }
};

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

function lerpAngle(current, target, alpha) {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * alpha;
}

const IS_SAFARI = typeof navigator !== 'undefined' && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

const QUALITY_PRESETS = {
  performance: {
    dpr: 1.0,
    antialias: !IS_SAFARI,
    powerPreference: 'low-power',
    shadowSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowIntervalMs: 85,
    minFrameMs: 20, // 50 FPS cap — cool on MacBook / Safari while keeping crisp 2048 PCFSoft shadows!
    shadowsEnabled: true
  },
  balanced: {
    dpr: 1.0,
    antialias: true,
    powerPreference: 'default',
    shadowSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowIntervalMs: 45,
    minFrameMs: 16.2, // 60 FPS cap
    shadowsEnabled: true
  },
  high: {
    dpr: Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 1.5),
    antialias: true,
    powerPreference: 'default',
    shadowSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowIntervalMs: 30,
    minFrameMs: 16.2,
    shadowsEnabled: true
  }
};

function Survival3DCanvas({
  stateRef: externalStateRef,
  myPlayerId,
  keysDownRef,
  mobileMoveRef,
  spectatorFollowIdRef,
  sfxMutedRef,
  quality = IS_SAFARI ? 'performance' : 'balanced',
  themeId = 'forest',
  previewThemeId = null,
  onAim,
  onShoot,
  onStopShoot,
  onAction,
  onSpectatorFreeRoam
}) {
  const mountRef = useRef(null);
  const minimapRef = useRef(null);
  const overlayRef = useRef(null);
  const [webglError, setWebglError] = useState(null);
  const [worldReady, setWorldReady] = useState(false);
  const activeThemeId = previewThemeId || themeId || 'forest';

  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;

  const callbacksRef = useRef({ onAim, onShoot, onStopShoot, onAction, onSpectatorFreeRoam });
  callbacksRef.current = { onAim, onShoot, onStopShoot, onAction, onSpectatorFreeRoam };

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

    // ==================== 1. THREE.JS CORE SETUP (COOL GPU + FAST SAFARI!) ====================
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.balanced;
    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: preset.antialias,
        powerPreference: preset.powerPreference,
        stencil: false,
        failIfMajorPerformanceCaveat: false
      });
    } catch (e1) {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'low-power',
          stencil: false,
          failIfMajorPerformanceCaveat: false
        });
      } catch (e2) {
        console.error('[Survival3D] WebGL initialization failed:', e1, e2);
        setWebglError('Tarayıcınızda WebGL / donanım hızlandırma kapalı görünüyor. Tarayıcı ayarlarından "Donanım hızlandırma"yı açabilir veya Survival 2D modunu oynayabilirsiniz.');
        return;
      }
    }

    const themePal = getSurvivalThemePalette(activeThemeId);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themePal.skyHex);
    scene.fog = new THREE.FogExp2(themePal.fogHex, themePal.fogDensity);

    const initW = container.clientWidth || window.innerWidth || 1280;
    const initH = container.clientHeight || window.innerHeight || 720;

    const camera = new THREE.PerspectiveCamera(42, initW / Math.max(1, initH), 25, 4200);
    camera.position.set(2100, 530, 2395);
    camera.lookAt(2100, 14, 2100);

    renderer.setPixelRatio(preset.dpr);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = activeThemeId === 'arctic' ? 0.90 : 0.96;
    renderer.shadowMap.enabled = preset.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Throttled 2048x2048 PCFSoftShadowMap updates (~12-33Hz -> diorama sharpness without GPU overheating!)
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    // PMREMGenerator + RoomEnvironment for rich stylized diorama ambient reflections!
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.36;
    pmremGenerator.dispose();
    roomEnv.dispose();

    // EffectComposer + Strict Selective UnrealBloomPass (threshold 0.92, strength 0.25, radius 0.30 -> ONLY tracers, energy zone & loot rings bloom!)
    let composer = null;
    let bloomPass = null;
    let composerRT = null;
    try {
      composerRT = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: 0
      });
      composer = new EffectComposer(renderer, composerRT);
      composer.setPixelRatio(preset.dpr);
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        0.25, // strength: crisp restrained glow, zero white blowout!
        0.30, // radius: tight clean halo
        0.92  // threshold: buildings, bridges & river edges never bloom!
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch (bloomErr) {
      console.warn('[Survival3D] Falling back to direct renderer:', bloomErr);
      composer = null;
    }

    const handleContextLost = (e) => {
      e.preventDefault();
      console.warn('[Survival3D] WebGL context lost');
    };
    const handleContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const assetLib = createSharedAssetLibrary();

    // ==================== 2. WARM SUNLIGHT, HEMISPHERE AMBIENT & 2048x2048 PCFSOFT SHADOWS ====================
    const hemiLight = new THREE.HemisphereLight(themePal.hemiSky, themePal.hemiGround, themePal.hemiInt * 0.80);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(themePal.sunColor, themePal.sunInt * 0.84);
    sunLight.castShadow = preset.shadowsEnabled;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 80;
    sunLight.shadow.camera.far = 2100;
    const shadowExtent = 540;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const flashLight = new THREE.PointLight(0xf97316, 0, 420);
    flashLight.position.set(2100, 50, 2100);
    scene.add(flashLight);

    // ==================== 3. PROCEDURAL PBR MATERIALS (COLOR + BUMP + ROUGHNESS) & STYLIZED GEOMETRIES ====================
    const terrainMaps = themePal.createTerrainMaps
      ? themePal.createTerrainMaps()
      : { map: createGrassTexture(), ...createSurfaceDetailMaps('grass', 24) };
    const grassTex = terrainMaps.map;
    const concreteTex = createConcreteTexture();
    const crateTex = createCrateTexture();
    const barrelTex = createBarrelTexture();
    const floorTex = createFloorTileTexture();
    const cobbleTex = createRoadTexture('cobble');
    const dirtTex = createRoadTexture('dirt');
    const asphaltTex = createAsphaltTexture();

    // Dedicated procedural bump + roughness maps (seamless 1024x1024 Perlin fBM for terrain!)
    const grassDetail = { bumpMap: terrainMaps.bumpMap, roughnessMap: terrainMaps.roughnessMap };
    const concreteDetail = createSurfaceDetailMaps('concrete', 1);
    const crateDetail = createSurfaceDetailMaps('crate', 1);
    const containerDetail = createSurfaceDetailMaps('container', 1);
    const barrelDetail = createSurfaceDetailMaps('barrel', 1);
    const asphaltDetail = createSurfaceDetailMaps('asphalt', 3);
    const microNoiseTex = getSharedMicroNoiseTexture();
    const { wispTex: cloudWispTex, shadowTex: cloudShadowTex } = createSoftCloudTextures();

    const containerMaterials = {};
    let containerCounter = 0;
    const getContainerMaterial = (hex) => {
      const themedHex = themePal.containerColors
        ? themePal.containerColors[(containerCounter++) % themePal.containerColors.length]
        : (hex || '#ef4444');
      if (!containerMaterials[themedHex]) {
        containerMaterials[themedHex] = new THREE.MeshStandardMaterial({
          map: createContainerTexture(themedHex),
          bumpMap: containerDetail.bumpMap,
          bumpScale: 1.45,
          roughnessMap: containerDetail.roughnessMap,
          roughness: 0.62,
          metalness: 0.44
        });
      }
      return containerMaterials[themedHex];
    };

    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: themePal.concreteTint,
      bumpMap: concreteDetail.bumpMap,
      bumpScale: 1.1,
      roughnessMap: concreteDetail.roughnessMap,
      roughness: 0.88,
      metalness: 0.04
    });
    const terracottaCapMat = new THREE.MeshStandardMaterial({
      color: themePal.roofCapHex,
      bumpMap: concreteDetail.bumpMap,
      bumpScale: 0.6,
      roughnessMap: microNoiseTex,
      roughness: 0.82,
      metalness: 0.06
    });
    const containerFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      bumpMap: microNoiseTex,
      bumpScale: 0.5,
      roughnessMap: microNoiseTex,
      roughness: 0.52,
      metalness: 0.58
    });
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.35, roughness: 0.3 });
    const perimeterMat = new THREE.MeshStandardMaterial({
      color: themePal.perimeterHex,
      bumpMap: concreteDetail.bumpMap,
      bumpScale: 0.9,
      roughnessMap: concreteDetail.roughnessMap,
      roughness: 0.86,
      metalness: 0.05
    });
    const barrelMat = new THREE.MeshStandardMaterial({
      map: barrelTex,
      bumpMap: barrelDetail.bumpMap,
      bumpScale: 1.15,
      roughnessMap: barrelDetail.roughnessMap,
      roughness: 0.62,
      metalness: 0.56
    });
    const barrelCapMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughnessMap: barrelDetail.roughnessMap, roughness: 0.48, metalness: 0.56 });
    const barrelSteelRingMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      bumpMap: microNoiseTex,
      bumpScale: 0.45,
      roughnessMap: barrelDetail.roughnessMap,
      roughness: 0.28,
      metalness: 0.82
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: themePal.trunkHex,
      bumpMap: microNoiseTex,
      bumpScale: 0.7,
      roughnessMap: microNoiseTex,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true
    });
    const rockMat = new THREE.MeshStandardMaterial({
      color: themePal.rockHex,
      bumpMap: concreteDetail.bumpMap,
      bumpScale: 0.85,
      roughnessMap: microNoiseTex,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true
    });
    const mossCapMat = new THREE.MeshStandardMaterial({
      color: themePal.mossCapHex,
      bumpMap: microNoiseTex,
      bumpScale: 0.55,
      roughnessMap: microNoiseTex,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true
    });
    const bushMat = new THREE.MeshStandardMaterial({
      color: themePal.bushHex,
      bumpMap: microNoiseTex,
      bumpScale: 0.5,
      roughnessMap: microNoiseTex,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
      transparent: true,
      opacity: 0.92
    });
    const berryMat = new THREE.MeshStandardMaterial({ color: themePal.berryHex, roughness: 0.35, metalness: 0.05, emissive: themePal.berryHex, emissiveIntensity: 0.25 });
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: crateDetail.bumpMap,
      bumpScale: 0.5,
      roughnessMap: crateDetail.roughnessMap,
      roughness: 0.78,
      metalness: 0.04
    });
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: cobbleTex,
      color: themePal.roadTint || 0x767c82,
      bumpMap: asphaltDetail.bumpMap,
      bumpScale: 0.95,
      roughnessMap: asphaltDetail.roughnessMap,
      roughness: 0.86,
      metalness: 0.06
    });
    const dirtMat = new THREE.MeshStandardMaterial({
      map: dirtTex,
      color: themePal.dirtTint || 0x7c6548,
      bumpMap: grassDetail.bumpMap,
      bumpScale: 0.7,
      roughnessMap: grassDetail.roughnessMap,
      roughness: 0.94,
      metalness: 0.02
    });
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      bumpMap: asphaltDetail.bumpMap,
      bumpScale: 1.05,
      roughnessMap: asphaltDetail.roughnessMap,
      roughness: 0.82,
      metalness: 0.08
    });
    const campGroundMat = new THREE.MeshStandardMaterial({ color: themePal.campGroundHex, bumpMap: microNoiseTex, roughnessMap: microNoiseTex, roughness: 0.92, metalness: 0.02 });
    const tentMat1 = new THREE.MeshStandardMaterial({ color: 0xea580c, bumpMap: microNoiseTex, roughnessMap: microNoiseTex, roughness: 0.85, flatShading: true });
    const tentMat2 = new THREE.MeshStandardMaterial({ color: 0x0284c7, bumpMap: microNoiseTex, roughnessMap: microNoiseTex, roughness: 0.85, flatShading: true });
    const fireEmberMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 1.6, roughness: 0.4 });

    const crateMatFull = new THREE.MeshStandardMaterial({
      map: crateTex,
      color: 0xffffff,
      bumpMap: crateDetail.bumpMap,
      bumpScale: 1.25,
      roughnessMap: crateDetail.roughnessMap,
      roughness: 0.78,
      metalness: 0.12
    });
    const crateMatDamaged = new THREE.MeshStandardMaterial({
      map: crateTex,
      color: 0xd6c3b0,
      bumpMap: crateDetail.bumpMap,
      bumpScale: 1.35,
      roughnessMap: crateDetail.roughnessMap,
      roughness: 0.85,
      metalness: 0.1
    });
    const crateMatCritical = new THREE.MeshStandardMaterial({
      map: crateTex,
      color: 0x9e836e,
      bumpMap: crateDetail.bumpMap,
      bumpScale: 1.45,
      roughnessMap: crateDetail.roughnessMap,
      roughness: 0.9,
      metalness: 0.08
    });
    const crateFrameMat = new THREE.MeshStandardMaterial({
      color: 0x6b3a17,
      bumpMap: crateDetail.bumpMap,
      bumpScale: 1.15,
      roughnessMap: crateDetail.roughnessMap,
      roughness: 0.84,
      metalness: 0.06
    });
    const crateBracketMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      bumpMap: microNoiseTex,
      bumpScale: 0.4,
      roughness: 0.34,
      metalness: 0.74
    });

    const treeCanopyMats = themePal.treeCanopyHexes.map(
      hex => new THREE.MeshStandardMaterial({
        color: hex,
        bumpMap: microNoiseTex,
        bumpScale: 0.5,
        roughnessMap: microNoiseTex,
        roughness: 0.84,
        metalness: 0.02,
        flatShading: true
      })
    );
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: themePal.snowCapHex || 0xf1f5f9,
      bumpMap: microNoiseTex,
      bumpScale: 0.45,
      roughnessMap: microNoiseTex,
      roughness: 0.78,
      metalness: 0.05,
      flatShading: true
    });
    const sharedPineConeGeo = createDisplacedGeometry(new THREE.ConeGeometry(1, 1.45, 7, 2), 0.07, 4.1, 2.3);
    const sharedCactusGeo = createDisplacedGeometry(new THREE.CapsuleGeometry(0.45, 1.9, 4, 7), 0.06, 5.0, 1.4);

    // Ultra-light translucent cloud veils (opacity: 0.14) + subtle ground shadow — zero obscuring white fog blobs!
    const cloudWispMat = new THREE.MeshBasicMaterial({
      map: cloudWispTex,
      color: 0xdbe6f0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cloudSelfInsideWispMat = new THREE.MeshBasicMaterial({
      map: cloudWispTex,
      color: 0xdbe6f0,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cloudGroundShadowMat = new THREE.MeshBasicMaterial({
      map: cloudShadowTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    const smokeCoreMat = new THREE.MeshBasicMaterial({
      map: cloudWispTex,
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const smokeSelfInsideMat = new THREE.MeshBasicMaterial({
      map: cloudWispTex,
      color: 0xd8e0e8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // Custom GLSL Water Shaders for Ponds & Outer Ocean (shared across all ponds/ocean, 1 uniform tick per frame!)
    const pondWaterShaderMat = createWaterShaderMaterial({
      mode: 'pond',
      shallowHex: themePal.waterShallowHex ?? 0x1ea8bd,
      deepHex: themePal.waterDeepHex ?? 0x0a2947,
      skyHex: themePal.waterSkyHex ?? 0x6296b8,
      foamHex: 0xdfeff7,
      flowDir: [0.35, 0.55],
      scale: 0.028,
      shoreWidth: 0.28
    });
    const oceanWaterShaderMat = createWaterShaderMaterial({
      mode: 'ocean',
      shallowHex: themePal.waterShallowHex ?? 0x187f9c,
      deepHex: themePal.waterDeepHex ?? 0x08223d,
      skyHex: themePal.waterSkyHex ?? 0x5688aa,
      foamHex: 0xcbe3f0,
      flowDir: [0.22, 0.35],
      scale: 0.0085,
      shoreWidth: 0.20
    });
    const pondShoreMat = new THREE.MeshStandardMaterial({
      color: 0x665e4c,
      bumpMap: grassDetail.bumpMap,
      bumpScale: 0.55,
      roughness: 0.94,
      metalness: 0.02
    });

    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const sharedTrunkGeo = createDisplacedGeometry(new THREE.CylinderGeometry(0.68, 0.96, 46, 7, 2), 0.05, 0.18, 0.9);
    const sharedCanopyGeo = createDisplacedGeometry(new THREE.IcosahedronGeometry(1, 1), 0.11, 3.6, 1.1);
    const sharedRockGeo = createDisplacedGeometry(new THREE.DodecahedronGeometry(1, 1), 0.14, 3.4, 2.7);
    const sharedMossGeo = createDisplacedGeometry(new THREE.DodecahedronGeometry(0.48, 0), 0.12, 4.2, 3.5);
    const sharedBushGeo = createDisplacedGeometry(new THREE.IcosahedronGeometry(1, 1), 0.13, 3.8, 4.1);
    const sharedBerryGeo = new THREE.SphereGeometry(3.2, 5, 4);
    const sharedLanternGeo = new THREE.SphereGeometry(5.5, 6, 5);
    const sharedCloudPuffGeo = new THREE.PlaneGeometry(2.15, 2.15);
    const sharedGrassTuftGeo = createGrassTuftGeometry();
    const sharedPebbleGeo = createDisplacedGeometry(new THREE.DodecahedronGeometry(4.2, 0), 0.18, 0.9, 3.1);
    const grassTuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, // White base so InstancedMesh per-instance colors (tuftHex / tuftAltHex) render cleanly!
      bumpMap: microNoiseTex,
      bumpScale: 0.35,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true
    });
    const pebbleMat = new THREE.MeshStandardMaterial({
      color: themePal.pebbleHex || 0x5e645e,
      bumpMap: concreteDetail.bumpMap,
      bumpScale: 0.6,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true
    });

    const barrelGeo = new THREE.CylinderGeometry(19, 19, 44, 14);
    const barrelRingGeo = new THREE.TorusGeometry(19.3, 1.35, 7, 18);
    const bulletGeo = new THREE.BoxGeometry(20, 3.6, 3.6);
    const rocketGeo = new THREE.ConeGeometry(5.5, 22, 7);
    rocketGeo.rotateZ(-Math.PI / 2);
    const grenadeGeo = new THREE.DodecahedronGeometry(6.8, 1);
    const smokeCanGeo = new THREE.CylinderGeometry(4.8, 4.8, 13, 8);
    const impulseOrbGeo = new THREE.OctahedronGeometry(7.2, 1);
    const shellGeo = new THREE.ConeGeometry(9, 28, 7);
    shellGeo.rotateX(Math.PI);

    const fragMat = new THREE.MeshLambertMaterial({ color: 0x16a34a, emissive: 0xef4444, emissiveIntensity: 0.4 });
    const smokeProjMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0, emissive: 0x94a3b8, emissiveIntensity: 0.3 });
    const impulseProjMat = new THREE.MeshLambertMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.75 });
    const shellMat = new THREE.MeshLambertMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0.55 });

    // ==================== 4. WORLD GROUPS & ZERO-ALLOCATION OBJECT POOLS ====================
    const staticWorldGroup = new THREE.Group();
    scene.add(staticWorldGroup);
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    let builtSessionId = null;
    let builtObstacleCount = -1;
    let markedReady = false;
    let landmarkAnimHandles = null;
    const treeEntries = [];
    const pondRippleMeshes = [];
    const jumpPadRings = [];
    const campfireFlames = [];

    const crateMap = new Map();
    const barrelMap = new Map();
    const lootMap = new Map();
    const playerMap = new Map();
    const grenadeMap = new Map();
    const cloudMap = new Map();
    const scooterMap = new Map();
    const airdropMap = new Map();
    const smokeCloudMap = new Map();
    const shellMap = new Map();

    // Bullet Pool: HDR Selective-Bloom Glowing Tapered 3D Tracer Bolts!
    const BULLET_POOL_SIZE = 120;
    const bulletCoreGeo = new THREE.BoxGeometry(14, 3.8, 3.8);
    const bulletTailGeo = new THREE.BoxGeometry(34, 2.2, 2.2);
    const bulletPool = [];
    for (let i = 0; i < BULLET_POOL_SIZE; i++) {
      const grp = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.9), toneMapped: false });
      const coreMesh = new THREE.Mesh(bulletCoreGeo, coreMat);
      coreMesh.position.x = 6;
      const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef08a).multiplyScalar(1.55), toneMapped: false, transparent: true, opacity: 0.78, depthWrite: false });
      const tailMesh = new THREE.Mesh(bulletTailGeo, tailMat);
      tailMesh.position.x = -14;
      grp.add(coreMesh, tailMesh);
      grp.visible = false;
      dynamicGroup.add(grp);
      bulletPool.push({ mesh: grp, coreMesh, coreMat, tailMesh, tailMat, isRocket: false });
    }

    // ZERO-ALLOCATION PARTICLE POOL (140 debris/planks/dust/smoke + 8 fireballs + 10 shockwaves + 12 scorch craters!)
    const debrisGeo = new THREE.DodecahedronGeometry(4.4, 0);
    const plankGeo = new THREE.BoxGeometry(16, 3.0, 5.5);
    const debrisPool = [];
    for (let i = 0; i < 140; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
      const mesh = new THREE.Mesh(debrisGeo, mat);
      mesh.visible = false;
      dynamicGroup.add(mesh);
      debrisPool.push({ active: false, type: 'debris', mesh, mat, vx: 0, vy: 0, vz: 0, gravity: 300, life: 0, maxLife: 1, startOp: 1, isPlank: false });
    }
    const fireballGeo = new THREE.SphereGeometry(1, 12, 10);
    const fireballPool = [];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf97316).multiplyScalar(1.7), toneMapped: false, transparent: true, opacity: 0.88 });
      const mesh = new THREE.Mesh(fireballGeo, mat);
      mesh.visible = false;
      dynamicGroup.add(mesh);
      fireballPool.push({ active: false, mesh, mat, targetScale: 100, life: 0, maxLife: 0.45 });
    }
    const shockGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    const shockPool = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef08a).multiplyScalar(1.55), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      dynamicGroup.add(mesh);
      shockPool.push({ active: false, mesh, mat, targetScale: 120, life: 0, maxLife: 0.5 });
    }
    // Pooled Scorched Explosion Crater Decals on Ground (fades gently over 7s!)
    const craterGeo = new THREE.CircleGeometry(1, 18);
    const craterPool = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x1c1917, transparent: true, opacity: 0.55, depthWrite: false });
      const mesh = new THREE.Mesh(craterGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 1.15;
      mesh.visible = false;
      dynamicGroup.add(mesh);
      craterPool.push({ active: false, mesh, mat, life: 0, maxLife: 7.0 });
    }

    // ---- LIVING COASTAL ATMOSPHERE (Only 2 lightweight draw calls total!) ----
    // 1. Sunlit Floating Golden Dust/Pollen Motes following camera
    const moteCount = 75;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 1100;
      motePos[i * 3 + 1] = 18 + Math.random() * 110;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 1100;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({ color: themePal.moteHex, size: themePal.moteSize, transparent: true, opacity: themePal.moteOpacity, depthWrite: false });
    const ambientMotes = new THREE.Points(moteGeo, moteMat);
    scene.add(ambientMotes);

    // 2. Soaring Overhead Coastal Seagull Flock gliding gracefully over the island!
    const seagullFlock = new THREE.Group();
    const birdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(14, 5);
    const seagulls = [];
    for (let b = 0; b < 4; b++) {
      const bg = new THREE.Group();
      const leftW = new THREE.Mesh(wingGeo, birdMat);
      leftW.rotation.x = -Math.PI / 2;
      leftW.position.x = -6;
      const rightW = new THREE.Mesh(wingGeo, birdMat);
      rightW.rotation.x = -Math.PI / 2;
      rightW.position.x = 6;
      bg.add(leftW, rightW);
      bg.position.set(b * 38 - 55, 225 + (b % 2) * 16, b * 24 - 30);
      seagullFlock.add(bg);
      seagulls.push({ leftW, rightW, phase: b * 1.4 });
    }
    scene.add(seagullFlock);

    let camShake = 0;

    let debrisCursor = 0;
    const allocDebris = () => {
      for (let k = 0; k < debrisPool.length; k++) {
        const idx = (debrisCursor + k) % debrisPool.length;
        if (!debrisPool[idx].active) {
          debrisCursor = (idx + 1) % debrisPool.length;
          return debrisPool[idx];
        }
      }
      debrisCursor = (debrisCursor + 1) % debrisPool.length;
      return debrisPool[debrisCursor];
    };

    const spawnBurst = (wx, wy, wz, colorHex, count, speed, gravity = 300, usePlanks = false) => {
      for (let i = 0; i < count; i++) {
        const pt = allocDebris();
        pt.active = true;
        pt.type = 'debris';
        if (pt.isPlank !== usePlanks) {
          pt.isPlank = usePlanks;
          pt.mesh.geometry = usePlanks ? plankGeo : debrisGeo;
        }
        pt.mat.color.setHex(colorHex);
        pt.mat.opacity = 1;
        pt.mesh.position.set(wx + (Math.random() - 0.5) * 14, wy, wz + (Math.random() - 0.5) * 14);
        const s = usePlanks ? (0.85 + Math.random() * 0.7) : (0.7 + Math.random() * 0.9);
        pt.mesh.scale.set(s, s, s);
        pt.mesh.visible = true;
        const a = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.85);
        pt.vx = Math.cos(a) * spd;
        pt.vy = (usePlanks ? 115 : 75) + Math.random() * 160;
        pt.vz = Math.sin(a) * spd;
        pt.gravity = gravity;
        pt.life = (usePlanks ? 0.65 : 0.48) + Math.random() * 0.35;
        pt.maxLife = pt.life;
        pt.startOp = 1;
      }
    };

    const spawnSmokePuff = (wx, wy, wz, colorHex = 0xe2e8f0, scale = 1.4, life = 0.55) => {
      const pt = allocDebris();
      pt.active = true;
      pt.type = 'dust';
      if (pt.isPlank) {
        pt.isPlank = false;
        pt.mesh.geometry = debrisGeo;
      }
      pt.mat.color.setHex(colorHex);
      pt.startOp = 0.72;
      pt.mat.opacity = pt.startOp;
      pt.mesh.position.set(wx + (Math.random() - 0.5) * 8, wy, wz + (Math.random() - 0.5) * 8);
      pt.mesh.scale.set(scale, scale, scale);
      pt.mesh.visible = true;
      pt.vx = (Math.random() - 0.5) * 20;
      pt.vy = 22 + Math.random() * 20;
      pt.vz = (Math.random() - 0.5) * 20;
      pt.life = life;
      pt.maxLife = life;
    };

    const spawnCrater3D = (wx, wz, radius = 58) => {
      const cr = craterPool.find(c => !c.active) || craterPool[0];
      cr.active = true;
      cr.life = 7.5;
      cr.maxLife = 7.5;
      cr.mat.opacity = 0.52;
      cr.mesh.position.set(wx, 1.15, wz);
      cr.mesh.scale.set(radius * 0.55, radius * 0.55, 1);
      cr.mesh.visible = true;
    };

    const spawnFootstepPuff = (wx, wz, isWater, boostGold = false) => {
      const pt = allocDebris();
      pt.active = true;
      pt.type = 'dust';
      pt.mat.color.setHex(boostGold ? 0xfacc15 : isWater ? 0xbae6fd : 0xfef3c7);
      pt.startOp = boostGold ? 0.8 : isWater ? 0.68 : 0.48;
      pt.mat.opacity = pt.startOp;
      pt.mesh.position.set(wx + (Math.random() - 0.5) * 10, isWater ? 4 : 3.5, wz + (Math.random() - 0.5) * 10);
      pt.mesh.scale.set(0.65, 0.45, 0.65);
      pt.mesh.visible = true;
      pt.vx = (Math.random() - 0.5) * 18;
      pt.vy = boostGold ? 28 : isWater ? 32 : 16;
      pt.vz = (Math.random() - 0.5) * 18;
      pt.life = 0.34;
      pt.maxLife = 0.34;
    };

    const spawnShockwave = (wx, wz, radius, colorHex = 0xfef08a) => {
      const sw = shockPool.find(s => !s.active) || shockPool[0];
      sw.active = true;
      sw.mat.color.setHex(colorHex).multiplyScalar(1.55);
      sw.mat.opacity = 0.92;
      sw.mesh.position.set(wx, 3.2, wz);
      sw.mesh.scale.set(1, 1, 1);
      sw.mesh.visible = true;
      sw.targetScale = radius;
      sw.life = 0.48;
      sw.maxLife = 0.48;
    };

    const spawnExplosion3D = (wx, wz, radius = 140) => {
      const fb = fireballPool.find(f => !f.active) || fireballPool[0];
      fb.active = true;
      fb.mat.color.setHex(0xf97316).multiplyScalar(1.75);
      fb.mat.opacity = 0.88;
      fb.mesh.position.set(wx, 18, wz);
      fb.mesh.scale.set(1, 1, 1);
      fb.mesh.visible = true;
      fb.targetScale = radius * 0.72;
      fb.life = 0.42;
      fb.maxLife = 0.42;

      spawnShockwave(wx, wz, radius, 0xfef08a);
      spawnBurst(wx, 16, wz, 0xfbbf24, 14, 240, 260);
      spawnBurst(wx, 22, wz, 0xef4444, 10, 185, 220);
      spawnSmokePuff(wx, 28, wz, 0x475569, 2.4, 0.85);
      spawnCrater3D(wx, wz, radius);

      // Subtle cinematic camera shake when explosion happens nearby!
      const distCam = Math.hypot(wx - smoothCamTarget.x, wz - smoothCamTarget.z);
      if (distCam < 900) {
        camShake = Math.min(18, camShake + (1 - distCam / 900) * 14);
      }

      flashLight.position.set(wx, 65, wz);
      flashLight.intensity = 7.0;
    };

    // ==================== 5. HDR SELECTIVE-BLOOM ENERGY ZONE, BOMBARDMENT & GRENADE AIM PREVIEW ====================
    const zoneOuterGroundMat = new THREE.MeshBasicMaterial({ color: themePal.zoneGroundHex, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false });
    const zoneOuterGroundMesh = new THREE.Mesh(new THREE.RingGeometry(1.0, 35.0, 48), zoneOuterGroundMat);
    zoneOuterGroundMesh.rotation.x = -Math.PI / 2;
    zoneOuterGroundMesh.position.y = 2.4;
    zoneOuterGroundMesh.renderOrder = 3;
    zoneOuterGroundMesh.visible = false;
    scene.add(zoneOuterGroundMesh);

    const zoneWallMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(themePal.zoneWallHex).multiplyScalar(1.55),
      toneMapped: false,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const zoneWallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 180, 48, 1, true), zoneWallMat);
    zoneWallMesh.position.y = 90;
    zoneWallMesh.visible = false;
    scene.add(zoneWallMesh);

    const zoneEdgeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.990, 1.003, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(themePal.zoneEdgeHex).multiplyScalar(1.65),
        toneMapped: false,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95
      })
    );
    zoneEdgeRing.rotation.x = -Math.PI / 2;
    zoneEdgeRing.position.y = 2.6;
    zoneEdgeRing.visible = false;
    scene.add(zoneEdgeRing);

    const zoneTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.990, 1.0, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffffff).multiplyScalar(1.32),
        toneMapped: false,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      })
    );
    zoneTargetRing.rotation.x = -Math.PI / 2;
    zoneTargetRing.position.y = 2.4;
    zoneTargetRing.visible = false;
    scene.add(zoneTargetRing);

    // Bombardment Warning Zone (Feature 7)
    const bombZoneGroup = new THREE.Group();
    bombZoneGroup.visible = false;
    const bombDiscMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const bombDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), bombDiscMat);
    bombDisc.rotation.x = -Math.PI / 2;
    bombDisc.position.y = 2.5;
    const bombRingMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const bombRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 40), bombRingMat);
    bombRing.rotation.x = -Math.PI / 2;
    bombRing.position.y = 2.8;
    bombZoneGroup.add(bombDisc, bombRing);
    scene.add(bombZoneGroup);

    // 3D Grenade Aim Preview (adapts color for Frag / Smoke / Impulse!)
    const grenadePreviewGroup = new THREE.Group();
    grenadePreviewGroup.visible = false;
    scene.add(grenadePreviewGroup);

    const previewDiscMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
    const previewBlastDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 32), previewDiscMat);
    previewBlastDisc.rotation.x = -Math.PI / 2;
    previewBlastDisc.position.y = 2.8;
    grenadePreviewGroup.add(previewBlastDisc);

    const previewRingMat = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    const previewBlastRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 36), previewRingMat);
    previewBlastRing.rotation.x = -Math.PI / 2;
    previewBlastRing.position.y = 3.0;
    grenadePreviewGroup.add(previewBlastRing);

    const previewCenterDot = new THREE.Mesh(
      new THREE.RingGeometry(6, 12, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    previewCenterDot.rotation.x = -Math.PI / 2;
    previewCenterDot.position.y = 3.2;
    grenadePreviewGroup.add(previewCenterDot);

    const arcPoints = [];
    for (let i = 0; i <= 20; i++) arcPoints.push(new THREE.Vector3());
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
    const arcMat = new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });
    const arcLine = new THREE.Line(arcGeo, arcMat);
    arcLine.visible = false;
    scene.add(arcLine);

    // ==================== 6. FAST STYLIZED DIORAMA WORLD BUILDER (WITH BIOMES, ROADS & JUMP PADS) ====================
    const clearStaticWorld = () => {
      disposeLandmarks3D(landmarkAnimHandles);
      landmarkAnimHandles = null;
      while (staticWorldGroup.children.length > 0) {
        staticWorldGroup.remove(staticWorldGroup.children[0]);
      }
      treeEntries.length = 0;
      pondRippleMeshes.length = 0;
      jumpPadRings.length = 0;
      campfireFlames.length = 0;
    };

    const buildStaticWorld = (st) => {
      clearStaticWorld();
      const mapSize = st.mapSize || 4200;

      // Outer Island Ocean powered by Custom GLSL Water Shader (desert uses desert dunes sand)
      const oceanPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(mapSize + 4400, mapSize + 4400),
        activeThemeId === 'desert'
          ? new THREE.MeshStandardMaterial({
              color: themePal.oceanHex,
              bumpMap: microNoiseTex,
              bumpScale: 0.45,
              roughness: 0.92,
              metalness: 0.02
            })
          : oceanWaterShaderMat
      );
      oceanPlane.rotation.x = -Math.PI / 2;
      oceanPlane.position.set(mapSize / 2, -6, mapSize / 2);
      staticWorldGroup.add(oceanPlane);

      const beachRim = new THREE.Mesh(
        new THREE.PlaneGeometry(mapSize + 140, mapSize + 140),
        new THREE.MeshStandardMaterial({
          color: themePal.beachHex,
          bumpMap: grassDetail.bumpMap,
          bumpScale: 0.65,
          roughnessMap: grassDetail.roughnessMap,
          roughness: 0.9,
          metalness: 0.02
        })
      );
      beachRim.rotation.x = -Math.PI / 2;
      beachRim.position.set(mapSize / 2, -1.5, mapSize / 2);
      beachRim.receiveShadow = true;
      staticWorldGroup.add(beachRim);

      // Sunlit Procedural PBR Terrain (Color + Bump + Roughness!)
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(mapSize, mapSize),
        new THREE.MeshStandardMaterial({
          map: grassTex,
          bumpMap: grassDetail.bumpMap,
          bumpScale: 0.9,
          roughnessMap: grassDetail.roughnessMap,
          roughness: 0.9,
          metalness: 0.03
        })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(mapSize / 2, 0, mapSize / 2);
      ground.receiveShadow = true;
      staticWorldGroup.add(ground);

      // Feature 1: Connecting Roads (Cobble Highways & Dirt Connectors)
      (st.roads || []).forEach(rd => {
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(rd.w, rd.h),
          rd.style === 'cobble' ? cobbleMat : dirtMat
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(rd.x + rd.w / 2, 0.25, rd.y + rd.h / 2);
        mesh.receiveShadow = true;
        staticWorldGroup.add(mesh);
      });

      // Feature 1: Themed Biomes (Town Square, Container Ports, Pine Camps with Tents & Campfires!)
      const hasTreviLandmark = Boolean((st.landmarks || []).some(l => l.type === 'trevi'));
      (st.biomes || []).forEach((bm, bIdx) => {
        if (bm.type === 'town_square') {
          const plaza = new THREE.Mesh(new THREE.CircleGeometry(bm.radius, 36), cobbleMat);
          plaza.rotation.x = -Math.PI / 2;
          plaza.position.set(bm.x, 0.35, bm.y);
          plaza.receiveShadow = true;
          staticWorldGroup.add(plaza);

          if (!hasTreviLandmark) {
            // Simple fountain fallback only when landmarks feature is toggled OFF
            const rim = new THREE.Mesh(new THREE.TorusGeometry(46, 7, 8, 24), concreteMat);
            rim.rotation.x = Math.PI / 2;
            rim.position.set(bm.x, 6, bm.y);
            staticWorldGroup.add(rim);

            const pool = new THREE.Mesh(
              new THREE.CircleGeometry(42, 20),
              new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 })
            );
            pool.rotation.x = -Math.PI / 2;
            pool.position.set(bm.x, 3.5, bm.y);
            staticWorldGroup.add(pool);
          }
        } else if (bm.type === 'port') {
          const pad = new THREE.Mesh(new THREE.PlaneGeometry(bm.w, bm.h), asphaltMat);
          pad.rotation.x = -Math.PI / 2;
          pad.position.set(bm.x + bm.w / 2, 0.32, bm.y + bm.h / 2);
          pad.receiveShadow = true;
          staticWorldGroup.add(pad);
        } else if (bm.type === 'camp') {
          const patch = new THREE.Mesh(new THREE.CircleGeometry(bm.radius, 32), campGroundMat);
          patch.rotation.x = -Math.PI / 2;
          patch.position.set(bm.x, 0.28, bm.y);
          patch.receiveShadow = true;
          staticWorldGroup.add(patch);

          // Glowing central campfire
          const fireRing = new THREE.Mesh(new THREE.TorusGeometry(16, 4.5, 6, 12), rockMat);
          fireRing.rotation.x = Math.PI / 2;
          fireRing.position.set(bm.x, 3, bm.y);
          staticWorldGroup.add(fireRing);

          const flame = new THREE.Mesh(new THREE.ConeGeometry(11, 24, 7), fireEmberMat);
          flame.position.set(bm.x, 12, bm.y);
          staticWorldGroup.add(flame);
          campfireFlames.push({ mesh: flame, phase: bIdx * 1.7 });

          // Two cute camping tents around campfire
          [[-76, -54, 0.6, tentMat1], [74, 48, -2.4, tentMat2]].forEach(([dx, dz, rot, tMat]) => {
            const tent = new THREE.Mesh(new THREE.ConeGeometry(34, 38, 4), tMat);
            tent.position.set(bm.x + dx, 19, bm.y + dz);
            tent.rotation.y = rot;
            tent.castShadow = true;
            tent.receiveShadow = true;
            staticWorldGroup.add(tent);
          });
        }
      });

      // Iconic World Landmarks: Bosphorus Strait (GLSL Water Shader) & Dark Steel Bridge, Trevi Fountain, Eiffel, Pyramid, Pisa & Parthenon!
      landmarkAnimHandles = buildAllLandmarks3D(st, staticWorldGroup, themePal);

      // Feature 2: Glowing Jump Pads
      (st.jumpPads || []).forEach((pad, idx) => {
        const { group, ring } = createJumpPadMesh();
        group.position.set(pad.x, 0, pad.y);
        staticWorldGroup.add(group);
        jumpPadRings.push({ ring, phase: idx * 0.9 });
      });

      // House wooden floors + glowing corner lanterns
      const houseTops = (st.obstacles || []).filter(ob => ob.type === 'stone' && ob.id?.endsWith('_top'));
      houseTops.forEach(topWall => {
        const sz = topWall.w;
        const slab = new THREE.Mesh(new THREE.PlaneGeometry(sz - 4, sz - 4), floorMat);
        slab.rotation.x = -Math.PI / 2;
        slab.position.set(topWall.x + sz / 2, 0.5, topWall.y + sz / 2);
        slab.receiveShadow = true;
        staticWorldGroup.add(slab);

        [[topWall.x + 8, topWall.y + 8], [topWall.x + sz - 8, topWall.y + 8]].forEach(([lx, lz]) => {
          const orb = new THREE.Mesh(sharedLanternGeo, lanternMat);
          orb.position.set(lx, 78, lz);
          staticWorldGroup.add(orb);
        });
      });

      // Static Rectangular Obstacles with Architectural Bevels, Pilasters & Container Steel Frames!
      (st.obstacles || []).forEach(ob => {
        if (ob.type === 'crate' || ob.type === 'landmark_solid') return;
        const cx = ob.x + ob.w / 2;
        const cz = ob.y + ob.h / 2;

        if (ob.type === 'stone') {
          const isBunkerBlock = ob.w >= 70 && ob.h >= 70;
          const height = isBunkerBlock ? 80 : 68;
          const mesh = new THREE.Mesh(unitBoxGeo, concreteMat);
          mesh.scale.set(ob.w, height, ob.h);
          mesh.position.set(cx, height / 2, cz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);

          // Grounded stone plinth base bevel
          const plinth = new THREE.Mesh(unitBoxGeo, perimeterMat);
          plinth.scale.set(ob.w + 4, 8, ob.h + 4);
          plinth.position.set(cx, 4, cz);
          plinth.receiveShadow = true;
          staticWorldGroup.add(plinth);

          // Stepped chamfered roof cornice & cap
          const cornice = new THREE.Mesh(unitBoxGeo, terracottaCapMat);
          cornice.scale.set(ob.w + 6, 6, ob.h + 6);
          cornice.position.set(cx, height + 3, cz);
          cornice.castShadow = true;
          cornice.receiveShadow = true;
          staticWorldGroup.add(cornice);

          const upperCap = new THREE.Mesh(unitBoxGeo, terracottaCapMat);
          upperCap.scale.set(ob.w + 2, 4, ob.h + 2);
          upperCap.position.set(cx, height + 8, cz);
          staticWorldGroup.add(upperCap);

          // Corner architectural pilaster trims on bunker/house corners
          if (ob.w >= 26 && ob.h >= 26) {
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
              const post = new THREE.Mesh(unitBoxGeo, terracottaCapMat);
              post.scale.set(7, height + 2, 7);
              post.position.set(cx + sx * (ob.w / 2 - 1), height / 2, cz + sz * (ob.h / 2 - 1));
              staticWorldGroup.add(post);
            });
          }
        } else if (ob.type === 'container') {
          const height = 64;
          const mesh = new THREE.Mesh(unitBoxGeo, getContainerMaterial(ob.color));
          mesh.scale.set(ob.w, height, ob.h);
          mesh.position.set(cx, height / 2, cz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);

          // Heavy steel ISO corner frame rails (top, bottom + 4 vertical corner posts!)
          const topRail = new THREE.Mesh(unitBoxGeo, containerFrameMat);
          topRail.scale.set(ob.w + 4, 5.5, ob.h + 4);
          topRail.position.set(cx, height - 1.5, cz);
          const botRail = new THREE.Mesh(unitBoxGeo, containerFrameMat);
          botRail.scale.set(ob.w + 4, 5.5, ob.h + 4);
          botRail.position.set(cx, 2.75, cz);
          staticWorldGroup.add(topRail, botRail);

          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
            const post = new THREE.Mesh(unitBoxGeo, containerFrameMat);
            post.scale.set(6.5, height + 2, 6.5);
            post.position.set(cx + sx * (ob.w / 2), height / 2, cz + sz * (ob.h / 2));
            staticWorldGroup.add(post);
          });
        } else if (ob.type === 'wall') {
          const height = 42;
          const mesh = new THREE.Mesh(unitBoxGeo, perimeterMat);
          mesh.scale.set(ob.w, height, ob.h);
          mesh.position.set(cx, height / 2, cz);
          mesh.receiveShadow = true;
          staticWorldGroup.add(mesh);

          // Beveled coping cap along top of perimeter walls
          const wallCap = new THREE.Mesh(unitBoxGeo, terracottaCapMat);
          wallCap.scale.set(ob.w + 4, 5, ob.h + 4);
          wallCap.position.set(cx, height + 2.5, cz);
          staticWorldGroup.add(wallCap);
        }
      });

      // INSTANCED TREES, ROCKS & BUSHES: Collapses 640 separate meshes into just 8 GPU draw calls!!
      const dummy = new THREE.Object3D();
      const trees = (st.circularObstacles || []).filter(c => c.type === 'tree');
      const rocks = (st.circularObstacles || []).filter(c => c.type === 'rock');
      const bushes = st.bushes || [];

      if (trees.length > 0) {
        if (themePal.treeStyle === 'cactus') {
          // DESERT THEME: Iconic Instanced Saguaro Cacti with raised arms!
          const cactusInst = new THREE.InstancedMesh(sharedCactusGeo, treeCanopyMats[0], trees.length * 3);
          cactusInst.castShadow = true;
          cactusInst.receiveShadow = true;
          let ci = 0;
          trees.forEach((cob, idx) => {
            const hScale = Math.max(22, (cob.canopyRadius || 56) * 0.62);
            const rotY = (idx * 1.7) % (Math.PI * 2);
            // Main cactus column
            dummy.position.set(cob.x, hScale * 1.15, cob.y);
            dummy.rotation.set(0, rotY, 0);
            dummy.scale.set(hScale * 0.65, hScale, hScale * 0.65);
            dummy.updateMatrix();
            cactusInst.setMatrixAt(ci++, dummy.matrix);
            // Left raised saguaro arm
            dummy.position.set(cob.x + Math.cos(rotY) * hScale * 0.55, hScale * 1.4, cob.y + Math.sin(rotY) * hScale * 0.55);
            dummy.rotation.set(0, rotY, -0.52);
            dummy.scale.set(hScale * 0.42, hScale * 0.55, hScale * 0.42);
            dummy.updateMatrix();
            cactusInst.setMatrixAt(ci++, dummy.matrix);
            // Right raised saguaro arm
            dummy.position.set(cob.x - Math.cos(rotY) * hScale * 0.52, hScale * 1.1, cob.y - Math.sin(rotY) * hScale * 0.52);
            dummy.rotation.set(0, rotY, 0.52);
            dummy.scale.set(hScale * 0.40, hScale * 0.48, hScale * 0.40);
            dummy.updateMatrix();
            cactusInst.setMatrixAt(ci++, dummy.matrix);
          });
          staticWorldGroup.add(cactusInst);
        } else if (themePal.treeStyle === 'snow_pine') {
          // ARCTIC THEME: Compound Leaning Evergreen Trunks + 4 Overlapping Dark Spruce & Snow-Pillow Clusters!
          const trunkInst = new THREE.InstancedMesh(sharedTrunkGeo, trunkMat, trees.length);
          trunkInst.castShadow = true;
          trunkInst.receiveShadow = true;
          const baseCones = [];
          const midCones = [];
          const topCones = [];
          const snowPillows = [];
          trees.forEach((cob, idx) => {
            const leanX = Math.sin(idx * 2.1) * 0.075;
            const leanZ = Math.cos(idx * 1.7) * 0.075;
            dummy.position.set(cob.x, 21, cob.y);
            dummy.rotation.set(leanX, (idx * 1.1) % 6.28, leanZ);
            dummy.scale.set(cob.radius * 0.82, 0.95, cob.radius * 0.82);
            dummy.updateMatrix();
            trunkInst.setMatrixAt(idx, dummy.matrix);

            const cr = (cob.canopyRadius || 58) * 0.72;
            const ry = (idx * 1.3) % 6.28;
            baseCones.push({ x: cob.x, y: 46, z: cob.y, sx: cr * 1.04, sy: cr * 0.82, sz: cr * 1.04, ry });
            midCones.push({ x: cob.x + Math.cos(ry) * cr * 0.14, y: 72, z: cob.y + Math.sin(ry) * cr * 0.14, sx: cr * 0.82, sy: cr * 0.72, sz: cr * 0.82, ry: ry + 0.6 });
            topCones.push({ x: cob.x - Math.cos(ry) * cr * 0.08, y: 94, z: cob.y - Math.sin(ry) * cr * 0.08, sx: cr * 0.54, sy: cr * 0.62, sz: cr * 0.54, ry: ry + 1.2 });
            snowPillows.push({ x: cob.x + Math.cos(ry) * cr * 0.18, y: 58, z: cob.y + Math.sin(ry) * cr * 0.18, sx: cr * 0.52, sy: cr * 0.28, sz: cr * 0.52, ry: ry + 0.3 });
          });
          staticWorldGroup.add(trunkInst);

          const tiers = [
            { geo: sharedPineConeGeo, list: baseCones, mat: treeCanopyMats[0] },
            { geo: sharedPineConeGeo, list: midCones, mat: treeCanopyMats[1] },
            { geo: sharedPineConeGeo, list: topCones, mat: snowCapMat },
            { geo: sharedCanopyGeo, list: snowPillows, mat: snowCapMat }
          ];
          tiers.forEach(({ geo, list, mat }) => {
            const inst = new THREE.InstancedMesh(geo, mat, list.length);
            inst.castShadow = true;
            inst.receiveShadow = true;
            list.forEach((it, i) => {
              dummy.position.set(it.x, it.y, it.z);
              dummy.rotation.set(0, it.ry, 0);
              dummy.scale.set(it.sx, it.sy, it.sz);
              dummy.updateMatrix();
              inst.setMatrixAt(i, dummy.matrix);
            });
            staticWorldGroup.add(inst);
          });
        } else {
          // COMPOUND MULTI-CLUSTER TREES (Forest & Tropical): Slightly Leaning Dark Trunk + 4–5 Overlapping Varied-Tone Organic Foliage Clusters!
          const trunkInst = new THREE.InstancedMesh(sharedTrunkGeo, trunkMat, trees.length);
          trunkInst.castShadow = true;
          trunkInst.receiveShadow = true;

          const numShades = treeCanopyMats.length;
          const canopyBuckets = Array.from({ length: numShades }, () => []);

          trees.forEach((cob, idx) => {
            const ang = (idx * 2.39996) % (Math.PI * 2); // golden-angle distribution
            const leanX = Math.sin(ang) * 0.085;
            const leanZ = Math.cos(ang) * 0.085;
            const trunkHScale = 1.02 + ((idx * 17) % 10) * 0.028;
            dummy.position.set(cob.x, 22 * trunkHScale, cob.y);
            dummy.rotation.set(leanX, ang, leanZ);
            dummy.scale.set(cob.radius * 0.88, trunkHScale, cob.radius * 0.88);
            dummy.updateMatrix();
            trunkInst.setMatrixAt(idx, dummy.matrix);

            const cr = (cob.canopyRadius || 58) * (0.94 + ((idx * 13) % 7) * 0.03);
            const topShiftX = Math.sin(leanZ) * 26;
            const topShiftZ = -Math.sin(leanX) * 26;
            const cx0 = cob.x + topShiftX;
            const cz0 = cob.y + topShiftZ;
            const baseY = 48 * trunkHScale;

            // 5 Overlapping Compound Organic Foliage Clusters per Tree (varied sizes + mixed dark/mid/light green tones on the SAME tree!)
            const clusters = [
              // 1. Deep dark-green lower shadow core
              { ox: 0, oy: 0, oz: 0, sx: cr * 0.68, sy: cr * 0.50, sz: cr * 0.68, shade: (idx + 2) % numShades, ry: ang },
              // 2. Side lobe A (rich mid-dark green)
              { ox: Math.cos(ang) * cr * 0.36, oy: cr * 0.14, oz: Math.sin(ang) * cr * 0.36, sx: cr * 0.52, sy: cr * 0.44, sz: cr * 0.52, shade: (idx + 0) % numShades, ry: ang + 1.1 },
              // 3. Side lobe B (medium olive-forest green)
              { ox: Math.cos(ang + 2.15) * cr * 0.34, oy: cr * 0.10, oz: Math.sin(ang + 2.15) * cr * 0.34, sx: cr * 0.48, sy: cr * 0.42, sz: cr * 0.48, shade: (idx + 1) % numShades, ry: ang + 2.2 },
              // 4. Side lobe C (contrasting foliage accent)
              { ox: Math.cos(ang + 4.25) * cr * 0.32, oy: cr * 0.22, oz: Math.sin(ang + 4.25) * cr * 0.32, sx: cr * 0.42, sy: cr * 0.38, sz: cr * 0.42, shade: (idx + 3) % numShades, ry: ang + 3.4 },
              // 5. Sunlit top crown puff (lighter warm green highlight)
              { ox: Math.cos(ang + 0.7) * cr * 0.12, oy: cr * 0.42, oz: Math.sin(ang + 0.7) * cr * 0.12, sx: cr * 0.46, sy: cr * 0.36, sz: cr * 0.46, shade: (numShades - 1), ry: ang + 4.6 }
            ];
            // Vary 4 vs 5 clusters subtly so silhouettes feel handcrafted rather than cloned
            const count = idx % 3 === 0 ? 4 : 5;
            for (let k = 0; k < count; k++) {
              const cl = clusters[k];
              canopyBuckets[cl.shade].push({
                x: cx0 + cl.ox,
                y: baseY + cl.oy,
                z: cz0 + cl.oz,
                sx: cl.sx,
                sy: cl.sy,
                sz: cl.sz,
                rx: ((idx + k) % 5 - 2) * 0.08,
                ry: cl.ry,
                rz: ((idx * 3 + k) % 5 - 2) * 0.08
              });
            }
          });
          staticWorldGroup.add(trunkInst);

          canopyBuckets.forEach((items, bIdx) => {
            if (items.length === 0) return;
            const inst = new THREE.InstancedMesh(sharedCanopyGeo, treeCanopyMats[bIdx], items.length);
            inst.castShadow = true;
            inst.receiveShadow = true;
            items.forEach((it, i) => {
              dummy.position.set(it.x, it.y, it.z);
              dummy.rotation.set(it.rx || 0, it.ry, it.rz || 0);
              dummy.scale.set(it.sx, it.sy, it.sz);
              dummy.updateMatrix();
              inst.setMatrixAt(i, dummy.matrix);
            });
            staticWorldGroup.add(inst);
          });
        }
      }

      if (rocks.length > 0) {
        // COMPOUND 3-BOULDER ROCK CLUSTERS: Main sculpted boulder + 2 nestled companion stones per rock obstacle (1 draw call!)
        const rockInst = new THREE.InstancedMesh(sharedRockGeo, rockMat, rocks.length * 3);
        rockInst.castShadow = true;
        rockInst.receiveShadow = true;
        const mossInst = new THREE.InstancedMesh(sharedMossGeo, mossCapMat, rocks.length);

        let ri = 0;
        rocks.forEach((cob, idx) => {
          const ang = (idx * 2.13) % (Math.PI * 2);
          const r = cob.radius;
          // 1. Primary boulder (slightly off-center to make room for companion stones inside collision footprint)
          dummy.position.set(cob.x - Math.cos(ang) * r * 0.14, r * 0.52, cob.y - Math.sin(ang) * r * 0.14);
          dummy.rotation.set((idx * 0.7) % 3, (idx * 1.3) % 6, (idx * 0.4) % 3);
          dummy.scale.set(r * 0.90, r * 0.74, r * 0.86);
          dummy.updateMatrix();
          rockInst.setMatrixAt(ri++, dummy.matrix);

          // 2. Medium companion stone nestled on one flank
          dummy.position.set(cob.x + Math.cos(ang) * r * 0.50, r * 0.34, cob.y + Math.sin(ang) * r * 0.50);
          dummy.rotation.set((idx * 1.1) % 3, (idx * 2.1) % 6, (idx * 0.8) % 3);
          dummy.scale.set(r * 0.58, r * 0.46, r * 0.54);
          dummy.updateMatrix();
          rockInst.setMatrixAt(ri++, dummy.matrix);

          // 3. Smaller accent rock nestled at opposite diagonal
          const ang2 = ang + 2.35;
          dummy.position.set(cob.x + Math.cos(ang2) * r * 0.54, r * 0.22, cob.y + Math.sin(ang2) * r * 0.54);
          dummy.rotation.set((idx * 1.9) % 3, (idx * 0.9) % 6, (idx * 1.2) % 3);
          dummy.scale.set(r * 0.40, r * 0.32, r * 0.42);
          dummy.updateMatrix();
          rockInst.setMatrixAt(ri++, dummy.matrix);

          // Sculpted moss / snow cap resting on primary boulder
          dummy.position.set(cob.x - Math.cos(ang) * r * 0.08, r * 0.86, cob.y - Math.sin(ang) * r * 0.08);
          dummy.rotation.set(0, idx, 0);
          dummy.scale.set(r * 0.92, r * 0.38, r * 0.88);
          dummy.updateMatrix();
          mossInst.setMatrixAt(idx, dummy.matrix);
        });
        staticWorldGroup.add(rockInst, mossInst);
      }

      if (bushes.length > 0) {
        const bushInst = new THREE.InstancedMesh(sharedBushGeo, bushMat, bushes.length);
        bushInst.receiveShadow = true;
        const berryInst = new THREE.InstancedMesh(sharedBerryGeo, berryMat, bushes.length * 3);

        bushes.forEach((b, idx) => {
          dummy.position.set(b.x, b.radius * 0.26, b.y);
          dummy.rotation.set(0, idx, 0);
          dummy.scale.set(b.radius * 0.84, b.radius * 0.35, b.radius * 0.84);
          dummy.updateMatrix();
          bushInst.setMatrixAt(idx, dummy.matrix);

          for (let k = 0; k < 3; k++) {
            const ang = idx + k * 2.1;
            dummy.position.set(b.x + Math.cos(ang) * b.radius * 0.42, b.radius * 0.42, b.y + Math.sin(ang) * b.radius * 0.42);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            berryInst.setMatrixAt(idx * 3 + k, dummy.matrix);
          }
        });
        staticWorldGroup.add(bushInst, berryInst);
      }

      // INSTANCED GROUND DETAIL SCATTER: ~650 Grass Tufts + ~450 Pebbles in ONLY 2 Draw Calls!
      const isClearForGroundDetail = (gx, gz) => {
        for (let i = 0; i < (st.ponds || []).length; i++) {
          const pd = st.ponds[i];
          if ((gx - pd.x) ** 2 + (gz - pd.y) ** 2 < (pd.radius + 26) ** 2) return false;
        }
        for (let i = 0; i < (st.rivers || []).length; i++) {
          const rv = st.rivers[i];
          if (gx >= rv.x - 20 && gx <= rv.x + rv.w + 20 && gz >= rv.y && gz <= rv.y + rv.h) return false;
        }
        for (let i = 0; i < (st.roads || []).length; i++) {
          const rd = st.roads[i];
          if (gx >= rd.x - 10 && gx <= rd.x + rd.w + 10 && gz >= rd.y - 10 && gz <= rd.y + rd.h + 10) return false;
        }
        for (let i = 0; i < houseTops.length; i++) {
          const ht = houseTops[i];
          if (gx >= ht.x - 10 && gx <= ht.x + ht.w + 10 && gz >= ht.y - 10 && gz <= ht.y + ht.w + 10) return false;
        }
        return true;
      };

      let detSeed = 4219;
      const nextRand = () => {
        detSeed = (detSeed * 16807) % 2147483647;
        return (detSeed - 1) / 2147483646;
      };

      const tuftCoords = [];
      for (let i = 0; i < 2600 && tuftCoords.length < 1800; i++) {
        const gx = 120 + nextRand() * (mapSize - 240);
        const gz = 120 + nextRand() * (mapSize - 240);
        if (isClearForGroundDetail(gx, gz)) {
          tuftCoords.push({ x: gx, z: gz, s: 0.95 + nextRand() * 0.85, rot: nextRand() * Math.PI * 2, alt: nextRand() > 0.48 });
        }
      }
      if (tuftCoords.length > 0) {
        const tuftInst = new THREE.InstancedMesh(sharedGrassTuftGeo, grassTuftMat, tuftCoords.length);
        tuftInst.receiveShadow = true;
        const cA = new THREE.Color(themePal.tuftHex || 0x3d582c);
        const cB = new THREE.Color(themePal.tuftAltHex || 0x526e37);
        const tmpCol = new THREE.Color();
        tuftCoords.forEach((tc, i) => {
          dummy.position.set(tc.x, 0, tc.z);
          dummy.rotation.set((nextRand() - 0.5) * 0.16, tc.rot, (nextRand() - 0.5) * 0.16);
          dummy.scale.set(tc.s, tc.s * (0.9 + nextRand() * 0.35), tc.s);
          dummy.updateMatrix();
          tuftInst.setMatrixAt(i, dummy.matrix);
          tmpCol.copy(tc.alt ? cB : cA).offsetHSL((nextRand() - 0.5) * 0.02, 0, (nextRand() - 0.5) * 0.06);
          tuftInst.setColorAt(i, tmpCol);
        });
        if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
        staticWorldGroup.add(tuftInst);
      }

      const pebbleCoords = [];
      for (let i = 0; i < 950 && pebbleCoords.length < 650; i++) {
        const px = 120 + nextRand() * (mapSize - 240);
        const pz = 120 + nextRand() * (mapSize - 240);
        if (isClearForGroundDetail(px, pz)) {
          pebbleCoords.push({ x: px, z: pz, sx: 0.72 + nextRand() * 1.15, sz: 0.72 + nextRand() * 1.1, rot: nextRand() * Math.PI * 2 });
        }
      }
      if (pebbleCoords.length > 0) {
        const pebbleInst = new THREE.InstancedMesh(sharedPebbleGeo, pebbleMat, pebbleCoords.length);
        pebbleInst.receiveShadow = true;
        pebbleCoords.forEach((pc, i) => {
          dummy.position.set(pc.x, 1.4, pc.z);
          dummy.rotation.set(nextRand() * 0.6, pc.rot, nextRand() * 0.6);
          dummy.scale.set(pc.sx, 0.42, pc.sz);
          dummy.updateMatrix();
          pebbleInst.setMatrixAt(i, dummy.matrix);
        });
        staticWorldGroup.add(pebbleInst);
      }

      // Themed Ponds / Oasis / Glacial Lakes powered by Custom GLSL Water Shader (Voronoi waves, Fresnel depth & animated white shoreline foam!)
      (st.ponds || []).forEach(pond => {
        const shore = new THREE.Mesh(
          new THREE.CircleGeometry(pond.radius + 16, 32),
          pondShoreMat
        );
        shore.rotation.x = -Math.PI / 2;
        shore.position.set(pond.x, 0.28, pond.y);
        shore.receiveShadow = true;
        staticWorldGroup.add(shore);

        const water = new THREE.Mesh(
          new THREE.CircleGeometry(pond.radius, 36),
          pondWaterShaderMat
        );
        water.rotation.x = -Math.PI / 2;
        water.position.set(pond.x, 0.68, pond.y);
        staticWorldGroup.add(water);
      });
    };

    // ==================== 7. EVENTS & PROCEDURAL WEB AUDIO SFX ====================
    const handleServerEvents = (e) => {
      const events = e?.detail;
      if (!Array.isArray(events)) return;
      const curState = externalStateRef?.current;
      const audioOn = curState?.features?.audioAndEmotes !== false && !sfxMutedRef?.current;
      survival3DSfx.setMuted(!audioOn);

      events.forEach(evt => {
        if (evt.type === 'explosion') {
          spawnExplosion3D(evt.x, evt.y, evt.radius || 140);
          if (audioOn) survival3DSfx.playExplosion((evt.radius || 140) >= 120);
        } else if (evt.type === 'impulse') {
          spawnShockwave(evt.x, evt.y, evt.radius || 175, 0x22d3ee);
          spawnBurst(evt.x, 18, evt.y, 0x22d3ee, 16, 260, 120);
          if (audioOn) survival3DSfx.playImpulse();
        } else if (evt.type === 'smoke_pop') {
          spawnShockwave(evt.x, evt.y, evt.radius || 185, 0xe2e8f0);
          if (audioOn) survival3DSfx.playSmokePop();
        } else if (evt.type === 'jump_pad') {
          spawnShockwave(evt.x, evt.y, 85, 0x22d3ee);
          spawnBurst(evt.x, 10, evt.y, 0x67e8f9, 10, 160, 180);
          if (audioOn) survival3DSfx.playJumpPad();
        } else if (evt.type === 'gunshot') {
          const shooterEntry = playerMap.get(evt.playerId);
          if (shooterEntry?.rig) {
            shooterEntry.rig.muzzleFlashTimer = 0.075;
            shooterEntry.rig.recoilOffset = (evt.weaponId === 'awm' || evt.weaponId === 'm870' || evt.weaponId === 'rpg') ? 6.5 : 3.8;
          }
          if (evt.weaponId === 'rpg' && evt.playerId === myPlayerIdRef.current) {
            camShake = Math.min(14, camShake + 7);
          }
          if (audioOn && (evt.playerId === myPlayerIdRef.current || evt.weaponId === 'awm' || evt.weaponId === 'rpg')) {
            survival3DSfx.playWeapon(evt.weaponId);
          }
        } else if (evt.type === 'ricochet') {
          spawnBurst(evt.x, 22, evt.y, 0xfef08a, 7, 170, 240);
          if (audioOn) survival3DSfx.playRicochet();
        } else if (evt.type === 'hit') {
          spawnBurst(evt.x, 24, evt.y, 0xfb7185, 5, 130, 240);
        } else if (evt.type === 'missile_incoming') {
          if (audioOn) survival3DSfx.playMissileWhistle();
        } else if (evt.type === 'parachute_land') {
          spawnShockwave(evt.x, evt.y, 46, 0xe2e8f0);
          spawnBurst(evt.x, 6, evt.y, 0xfef3c7, 7, 95, 220, false);
          if (audioOn && evt.playerId === myPlayerIdRef.current) {
            survival3DSfx.playParachuteLand();
          }
        } else if (evt.type === 'scooter_bell') {
          if (audioOn) survival3DSfx.playScooterBell();
        } else if (evt.type === 'scooter_mount') {
          if (audioOn && evt.playerId === myPlayerIdRef.current) survival3DSfx.playScooterMount();
        } else if (evt.type === 'pickup') {
          if (audioOn && evt.playerId === myPlayerIdRef.current) survival3DSfx.playPickup();
        } else if (evt.type === 'airdrop_incoming' || evt.type === 'airdrop_opened') {
          if (audioOn) survival3DSfx.playAirdropAlert();
        } else if (evt.type === 'bombardment_warn') {
          if (audioOn) survival3DSfx.playBombardmentSiren();
        } else if (evt.type === 'emote') {
          if (audioOn) survival3DSfx.playEmote();
        } else if (evt.type === 'victory_lap') {
          spawnBurst(evt.x || 2100, 45, evt.y || 2100, 0xfacc15, 22, 260, 200);
          spawnBurst(evt.x || 2100, 55, evt.y || 2100, 0x38bdf8, 18, 240, 180);
          if (audioOn) survival3DSfx.playVictoryFanfare();
        }
      });
    };
    window.addEventListener('survival3d_events', handleServerEvents);

    // ==================== 8. MOUSE AIMING, GRENADE TARGETING & SPECTATOR ZOOM ====================
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const mouseNdc = new THREE.Vector2(0, 0);
    const hitPoint = new THREE.Vector3(2100, 0, 2100);
    const localPredicted = { x: 2100, y: 2100, initialized: false, sessionId: null };
    let localAimAngle = 0;

    // Free-roam spectator camera state
    const spectatorCam = { x: 2100, z: 2100, height: 740, initialized: false };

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

    const handleMouseMove = (e) => updateGroundAimFromClientXY(e.clientX, e.clientY);

    const handleMouseDown = (e) => {
      if (e.button !== 0 || e.target !== renderer.domElement) return;
      updateGroundAimFromClientXY(e.clientX, e.clientY);

      const curState = externalStateRef?.current;
      const curMyPlayer = curState?.players?.find(p => p.id === myPlayerIdRef.current);
      if (!curMyPlayer?.isAlive) return;

      const isGrenadeSlot =
        (curMyPlayer.activeSlot === 'grenade' && (curMyPlayer.grenades || 0) > 0) ||
        (curMyPlayer.activeSlot === 'smoke' && (curMyPlayer.smokeGrenades || 0) > 0) ||
        (curMyPlayer.activeSlot === 'impulse' && (curMyPlayer.impulseGrenades || 0) > 0);

      if (isGrenadeSlot && !curMyPlayer.scooterId) {
        const dx = hitPoint.x - localPredicted.x;
        const dy = hitPoint.z - localPredicted.y;
        const rawDist = Math.hypot(dx, dy);
        const targetDist = Math.min(550, Math.max(40, rawDist));
        const ang = Math.atan2(dy, dx);
        const grenadeType = curMyPlayer.activeSlot === 'smoke' ? 'smoke' : curMyPlayer.activeSlot === 'impulse' ? 'impulse' : 'frag';
        callbacksRef.current.onAction?.({
          action: 'throw_grenade',
          grenadeType,
          targetX: localPredicted.x + Math.cos(ang) * targetDist,
          targetY: localPredicted.y + Math.sin(ang) * targetDist
        });
        return;
      }
      callbacksRef.current.onShoot?.();
    };

    const handleMouseUp = (e) => {
      if (e.button === 0) callbacksRef.current.onStopShoot?.();
    };

    const handleSpectatorWheel = (e) => {
      const curState = externalStateRef?.current;
      const curMyPlayer = curState?.players?.find(p => p.id === myPlayerIdRef.current);
      if (curMyPlayer && !curMyPlayer.isAlive) {
        spectatorCam.height = Math.max(380, Math.min(1550, spectatorCam.height + e.deltaY * 0.7));
      }
    };

    const handleContextMenu = (e) => e.preventDefault();
    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.setSize(w, h);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('wheel', handleSpectatorWheel, { passive: true });
    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);

    // ==================== 9. MAIN 60FPS ANIMATION LOOP ====================
    let running = true;
    let animId = null;
    let lastFrameTime = performance.now();
    let lastMinimapTime = 0;
    let lastVictoryFirework = 0;
    let prevHp = null;
    let damageFlash = 0;
    let wetUntil = 0;
    const mountTime = performance.now();

    const smoothCamTarget = { x: 2100, z: 2100 };
    const smoothCamOffset = { height: 530, back: 295 };
    let smoothMyHeight = 0;

    const drawMinimap = (st, myP, px, py) => {
      const mCanvas = minimapRef.current;
      if (!mCanvas || !st) return;
      const mctx = mCanvas.getContext('2d');
      if (!mctx) return;

      const miniSize = mCanvas.width;
      const mapSize = st.mapSize || 4200;
      const sc = miniSize / mapSize;

      mctx.fillStyle = themePal.minimapBg;
      mctx.fillRect(0, 0, miniSize, miniSize);

      // Roads on radar
      (st.roads || []).forEach(rd => {
        mctx.fillStyle = rd.style === 'cobble' ? themePal.minimapRoadCobble : themePal.minimapRoadDirt;
        mctx.fillRect(rd.x * sc, rd.y * sc, Math.max(1.5, rd.w * sc), Math.max(1.5, rd.h * sc));
      });

      // Bosphorus Strait River & Bridges on Radar
      (st.rivers || []).forEach(rv => {
        mctx.fillStyle = themePal.minimapWater;
        mctx.fillRect(rv.x * sc, rv.y * sc, Math.max(3, rv.w * sc), rv.h * sc);
      });
      (st.bridges || []).forEach(br => {
        mctx.fillStyle = br.style === 'bosphorus' ? '#f8fafc' : '#b45309';
        mctx.fillRect(br.x * sc, br.y * sc, Math.max(4, br.w * sc), Math.max(2.5, br.h * sc));
        if (br.style === 'bosphorus') {
          mctx.strokeStyle = '#ef4444';
          mctx.lineWidth = 1;
          mctx.strokeRect(br.x * sc, br.y * sc, Math.max(4, br.w * sc), Math.max(2.5, br.h * sc));
        }
      });

      // Iconic Landmarks subtle golden diamond markers on Radar
      (st.landmarks || []).forEach(lm => {
        const lx = lm.x * sc;
        const ly = lm.y * sc;
        mctx.fillStyle = lm.type === 'trevi' ? '#38bdf8' : '#fde047';
        mctx.beginPath();
        mctx.moveTo(lx, ly - 3.2);
        mctx.lineTo(lx + 3.2, ly);
        mctx.lineTo(lx, ly + 3.2);
        mctx.lineTo(lx - 3.2, ly);
        mctx.closePath();
        mctx.fill();
      });

      // Ponds
      (st.ponds || []).forEach(pond => {
        mctx.beginPath();
        mctx.arc(pond.x * sc, pond.y * sc, Math.max(2, pond.radius * sc), 0, Math.PI * 2);
        mctx.fillStyle = '#06b6d4';
        mctx.fill();
      });

      // Obstacles
      (st.obstacles || []).forEach(ob => {
        if (ob.type === 'wall' || ob.type === 'stone' || ob.type === 'container') {
          mctx.fillStyle = ob.type === 'container' ? '#f59e0b' : (ob.type === 'stone' ? '#e2d5c3' : '#92400e');
          mctx.fillRect(ob.x * sc, ob.y * sc, Math.max(1.5, ob.w * sc), Math.max(1.5, ob.h * sc));
        }
      });

      // Jump pads (cyan dots)
      (st.jumpPads || []).forEach(pad => {
        mctx.beginPath();
        mctx.arc(pad.x * sc, pad.y * sc, 2.2, 0, Math.PI * 2);
        mctx.fillStyle = '#22d3ee';
        mctx.fill();
      });

      // Scooters (yellow tiny dots)
      (st.scooters || []).forEach(s => {
        if (s.riderId) return;
        mctx.fillStyle = '#fde047';
        mctx.fillRect(s.x * sc - 1.5, s.y * sc - 1.5, 3, 3);
      });

      // Airdrops (pulsing golden squares!)
      (st.airdrops || []).forEach(a => {
        if (a.opened) return;
        mctx.fillStyle = '#facc15';
        mctx.fillRect(a.x * sc - 3.5, a.y * sc - 3.5, 7, 7);
        mctx.strokeStyle = '#dc2626';
        mctx.lineWidth = 1.2;
        mctx.strokeRect(a.x * sc - 3.5, a.y * sc - 3.5, 7, 7);
      });

      // Bombardment Warning Circle on Radar
      if (st.bombardment) {
        mctx.beginPath();
        mctx.arc(st.bombardment.x * sc, st.bombardment.y * sc, st.bombardment.radius * sc, 0, Math.PI * 2);
        mctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        mctx.fill();
        mctx.strokeStyle = '#fca5a5';
        mctx.lineWidth = 1.5;
        mctx.stroke();
      }

      // Safe Zone + FULL RED SHADING OUTSIDE SAFE ZONE + Random Next Target Circle!
      if (st.mode === 'battle_royale' && st.zone) {
        const z = st.zone;
        mctx.save();
        mctx.beginPath();
        mctx.rect(0, 0, miniSize, miniSize);
        mctx.arc(z.x * sc, z.y * sc, z.currentRadius * sc, 0, Math.PI * 2, true);
        mctx.fillStyle = 'rgba(220, 38, 38, 0.46)';
        mctx.fill();
        mctx.restore();

        if (z.targetRadius && z.targetRadius < z.currentRadius) {
          mctx.beginPath();
          mctx.setLineDash([4, 4]);
          mctx.arc((z.targetX ?? z.x) * sc, (z.targetY ?? z.y) * sc, z.targetRadius * sc, 0, Math.PI * 2);
          mctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
          mctx.lineWidth = 1.3;
          mctx.stroke();
          mctx.setLineDash([]);
        }
        mctx.beginPath();
        mctx.arc(z.x * sc, z.y * sc, z.currentRadius * sc, 0, Math.PI * 2);
        mctx.strokeStyle = z.isShrinking ? '#fde047' : '#ffffff';
        mctx.lineWidth = 2;
        mctx.stroke();
      }

      // Spectator camera indicator OR Self dot
      if (myP?.isAlive) {
        mctx.beginPath();
        mctx.arc(px * sc, py * sc, 4, 0, Math.PI * 2);
        mctx.fillStyle = '#38bdf8';
        mctx.fill();
        mctx.beginPath();
        mctx.arc(px * sc, py * sc, 7 + Math.sin(Date.now() / 200) * 2, 0, Math.PI * 2);
        mctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        mctx.lineWidth = 1.5;
        mctx.stroke();
      } else {
        // Spectator view center
        mctx.strokeStyle = '#facc15';
        mctx.lineWidth = 1.5;
        mctx.strokeRect(smoothCamTarget.x * sc - 5, smoothCamTarget.z * sc - 5, 10, 10);
      }
    };

    let reportedLoopError = false;
    let lastShadowUpdate = 0;

    const animate = (frameNow) => {
      if (!running) return;
      animId = requestAnimationFrame(animate);

      // Pause 3D rendering completely when tab is hidden (0% background heat!)
      if (document.hidden) return;
      // Intelligent 50-60 FPS cap (prevents 120Hz MacBook ProMotion overheating!)
      if (frameNow - lastFrameTime < preset.minFrameMs) return;

      try {
        const dt = Math.min(0.05, Math.max(0.004, (frameNow - lastFrameTime) / 1000));
        lastFrameTime = frameNow;
        const dtScale = dt / 0.04;
        const nowMs = Date.now();

        const curState = externalStateRef?.current;
        if (!curState) return;

        const mapSize = curState.mapSize || 4200;
        const curMyId = myPlayerIdRef.current;
        const myPlayer = curState.players?.find(p => p.id === curMyId);

        // ---- A. Build Static World ONCE per real session (no redundant rebuild & no blue flash!) ----
        const staticObsCount = (curState.obstacles?.length || 0) + (curState.circularObstacles?.length || 0) + (curState.roads?.length || 0);
        const hasRealMap = staticObsCount > 0 || (frameNow - mountTime > 600);
        if (hasRealMap && (builtSessionId !== curState.sessionId || (builtObstacleCount === 0 && staticObsCount > 0))) {
          builtSessionId = curState.sessionId;
          builtObstacleCount = staticObsCount;
          buildStaticWorld(curState);
          if (!markedReady) {
            markedReady = true;
            setWorldReady(true);
          }
        }
        if (!markedReady) return;

        // ---- B. Local Client-Side Prediction & Free-Roam Spectator Camera ----
        let inWaterFinal = false;
        let localIsWet = false;

        if (myPlayer && myPlayer.isAlive) {
          spectatorCam.initialized = false;
          if (prevHp !== null && myPlayer.hp < prevHp - 1) {
            damageFlash = Math.min(0.72, damageFlash + 0.45);
          }
          prevHp = myPlayer.hp;

          if (!localPredicted.initialized || localPredicted.sessionId !== curState.sessionId) {
            localPredicted.x = myPlayer.x;
            localPredicted.y = myPlayer.y;
            localPredicted.initialized = true;
            localPredicted.sessionId = curState.sessionId;
            smoothCamTarget.x = myPlayer.x;
            smoothCamTarget.z = myPlayer.y;
            smoothMyHeight = myPlayer.z || 0;
          }

          let mx = 0;
          let my = 0;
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
          const mLen = Math.hypot(mx, my);
          if (mLen > 0) {
            mx /= mLen;
            my /= mLen;
          }

          let inWater = false;
          if (Array.isArray(curState.ponds)) {
            for (let i = 0; i < curState.ponds.length; i++) {
              const pond = curState.ponds[i];
              if ((localPredicted.x - pond.x) ** 2 + (localPredicted.y - pond.y) ** 2 < pond.radius * pond.radius) {
                inWater = true;
                break;
              }
            }
          }
          if (!inWater && Array.isArray(curState.rivers) && curState.rivers.length) {
            const onBridge = (curState.bridges || []).some(
              br => localPredicted.x >= br.x && localPredicted.x <= br.x + br.w && localPredicted.y >= br.y && localPredicted.y <= br.y + br.h
            );
            if (!onBridge) {
              for (let i = 0; i < curState.rivers.length; i++) {
                const rv = curState.rivers[i];
                if (localPredicted.x >= rv.x && localPredicted.x <= rv.x + rv.w && localPredicted.y >= rv.y && localPredicted.y <= rv.y + rv.h) {
                  inWater = true;
                  break;
                }
              }
            }
          }
          if (inWater) wetUntil = nowMs + 4000;
          localIsWet = inWater || Boolean(myPlayer.isWet) || nowMs < wetUntil;
          inWaterFinal = inWater || Boolean(myPlayer.inWater);

          let speedMult = inWaterFinal ? 0.55 : (localIsWet ? 0.75 : 1.0);
          if ((myPlayer.boost || 0) > 0) speedMult += (myPlayer.boost / 100) * 0.3;

          if (myPlayer.scooterId) {
            speedMult = 1.9;
            if (inWaterFinal) speedMult *= 0.65;
            if (keys?.shift) speedMult *= 1.3;
          }

          const step = 6.8 * (myPlayer.isParachuting ? 0.32 : speedMult) * dtScale;
          const pRadius = myPlayer.radius || 20;
          const flyingHigh = (myPlayer.z || 0) > 52;

          if (!flyingHigh && (mx !== 0 || my !== 0)) {
            localPredicted.x = Math.max(pRadius + 8, Math.min(mapSize - pRadius - 8, localPredicted.x + mx * step));
            resolveLocalObstacles(localPredicted, pRadius, curState.obstacles, curState.circularObstacles);
            localPredicted.y = Math.max(pRadius + 8, Math.min(mapSize - pRadius - 8, localPredicted.y + my * step));
            resolveLocalObstacles(localPredicted, pRadius, curState.obstacles, curState.circularObstacles);
          } else if (myPlayer.isParachuting && (mx !== 0 || my !== 0)) {
            localPredicted.x = Math.max(pRadius + 8, Math.min(mapSize - pRadius - 8, localPredicted.x + mx * step));
            localPredicted.y = Math.max(pRadius + 8, Math.min(mapSize - pRadius - 8, localPredicted.y + my * step));
          }

          const errX = myPlayer.x - localPredicted.x;
          const errY = myPlayer.y - localPredicted.y;
          const errDist = Math.hypot(errX, errY);
          if (errDist > 160 || flyingHigh) {
            localPredicted.x += errX * (flyingHigh ? 0.45 : 1);
            localPredicted.y += errY * (flyingHigh ? 0.45 : 1);
          } else if (errDist > 1.2) {
            const blend = 1 - Math.exp(-13 * dt);
            localPredicted.x += errX * blend;
            localPredicted.y += errY * blend;
          }

          const targetScope = SCOPE_CAMERA[myPlayer.scope || '1x'] || SCOPE_CAMERA['1x'];
          const zoomBlend = 1 - Math.exp(-4.5 * dt);
          smoothCamOffset.height += (targetScope.height - smoothCamOffset.height) * zoomBlend;
          smoothCamOffset.back += (targetScope.back - smoothCamOffset.back) * zoomBlend;

          const camBlend = 1 - Math.exp(-10 * dt);
          smoothCamTarget.x += (localPredicted.x - smoothCamTarget.x) * camBlend;
          smoothCamTarget.z += (localPredicted.y - smoothCamTarget.z) * camBlend;
          smoothMyHeight += ((myPlayer.z || 0) - smoothMyHeight) * (1 - Math.exp(-10 * dt));
        } else {
          // ---- FREE-ROAM SPECTATOR CAMERA MODE ----
          if (!spectatorCam.initialized) {
            spectatorCam.x = smoothCamTarget.x;
            spectatorCam.z = smoothCamTarget.z;
            spectatorCam.height = 760;
            spectatorCam.initialized = true;
          }

          const keys = keysDownRef?.current;
          let sx = 0;
          let sy = 0;
          if (keys) {
            if (keys.w) sy -= 1;
            if (keys.s) sy += 1;
            if (keys.a) sx -= 1;
            if (keys.d) sx += 1;
          }
          if (sx !== 0 || sy !== 0) {
            // Manual WASD seamlessly releases follow lock into free-roam!
            if (spectatorFollowIdRef?.current) {
              spectatorFollowIdRef.current = null;
              callbacksRef.current.onSpectatorFreeRoam?.();
            }
            const len = Math.hypot(sx, sy);
            const panSpeed = (keys?.shift ? 1100 : 620) * dt;
            spectatorCam.x = Math.max(150, Math.min(mapSize - 150, spectatorCam.x + (sx / len) * panSpeed));
            spectatorCam.z = Math.max(150, Math.min(mapSize - 150, spectatorCam.z + (sy / len) * panSpeed));
          } else if (spectatorFollowIdRef?.current) {
            const targetP = curState.players?.find(p => p.id === spectatorFollowIdRef.current && p.isAlive);
            if (targetP) {
              spectatorCam.x += (targetP.x - spectatorCam.x) * (1 - Math.exp(-8 * dt));
              spectatorCam.z += (targetP.y - spectatorCam.z) * (1 - Math.exp(-8 * dt));
            }
          }

          const camBlend = 1 - Math.exp(-10 * dt);
          smoothCamTarget.x += (spectatorCam.x - smoothCamTarget.x) * camBlend;
          smoothCamTarget.z += (spectatorCam.z - smoothCamTarget.z) * camBlend;
          smoothCamOffset.height += (spectatorCam.height - smoothCamOffset.height) * (1 - Math.exp(-8 * dt));
          smoothCamOffset.back += (spectatorCam.height * 0.52 - smoothCamOffset.back) * (1 - Math.exp(-8 * dt));
          smoothMyHeight *= Math.exp(-8 * dt);
        }

        // Apply subtle cinematic explosion/RPG camera shake + smooth parachute descent lift
        let shakeX = 0;
        let shakeZ = 0;
        if (camShake > 0.08) {
          shakeX = (Math.random() - 0.5) * camShake * 2;
          shakeZ = (Math.random() - 0.5) * camShake * 2;
          camShake *= Math.exp(-10 * dt);
        } else {
          camShake = 0;
        }
        // Scenic high-altitude showcase camera during pre-match Theme Select / Roulette!
        const isThemeSelect = curState.phase === 'theme_select' || curState.phase === 'roulette';
        if (isThemeSelect) {
          const orbitAng = frameNow * 0.00018;
          const cx = mapSize * 0.5;
          const cz = mapSize * 0.5;
          camera.position.set(
            cx + Math.cos(orbitAng) * 580,
            640,
            cz + Math.sin(orbitAng) * 580
          );
          camera.lookAt(cx, 18, cz);
          smoothCamTarget.x = cx;
          smoothCamTarget.z = cz;
        } else {
          const camLift = smoothMyHeight * 0.68;
          const lookLift = smoothMyHeight * 0.78;
          camera.position.set(
            smoothCamTarget.x + shakeX,
            smoothCamOffset.height + camLift,
            smoothCamTarget.z + smoothCamOffset.back + camLift * 0.36 + shakeZ
          );
          camera.lookAt(smoothCamTarget.x + shakeX * 0.4, 12 + lookLift, smoothCamTarget.z + shakeZ * 0.4);
        }

        // Living themed atmosphere: falling snowflakes (Arctic), swirling desert sand, or sunlit pollen!
        const moteY = themePal.moteFall
          ? (110 - ((frameNow * 0.045) % 110))
          : Math.sin(frameNow * 0.00085) * 14;
        ambientMotes.position.set(
          smoothCamTarget.x + Math.sin(frameNow * 0.00045) * 48,
          moteY,
          smoothCamTarget.z + Math.cos(frameNow * 0.00038) * 48
        );
        const birdOrbitAngle = frameNow * 0.00018;
        const birdOrbitR = 880;
        seagullFlock.position.set(
          mapSize * 0.5 + Math.cos(birdOrbitAngle) * birdOrbitR,
          Math.sin(frameNow * 0.0007) * 18,
          mapSize * 0.5 + Math.sin(birdOrbitAngle) * birdOrbitR
        );
        seagullFlock.rotation.y = -birdOrbitAngle;
        for (let b = 0; b < seagulls.length; b++) {
          const sg = seagulls[b];
          const flap = Math.sin(frameNow * 0.009 + sg.phase) * 0.42;
          sg.leftW.rotation.z = flap;
          sg.rightW.rotation.z = -flap;
        }

        // Throttled shadow map update (~13-30Hz instead of 120Hz -> 80% less shadow GPU heat!)
        if (preset.shadowsEnabled && (frameNow - lastShadowUpdate >= preset.shadowIntervalMs)) {
          lastShadowUpdate = frameNow;
          const texelStep = (shadowExtent * 2) / preset.shadowSize;
          const snappedX = Math.round(smoothCamTarget.x / texelStep) * texelStep;
          const snappedZ = Math.round(smoothCamTarget.z / texelStep) * texelStep;
          sunLight.position.set(snappedX + 380, 680, snappedZ + 290);
          sunLight.target.position.set(snappedX, 0, snappedZ);
          sunLight.target.updateMatrixWorld();
          renderer.shadowMap.needsUpdate = true;
        }

        // ---- C. Custom GLSL Water Shader Time Uniforms, Jump Pad Pulse, Campfires & World Landmarks ----
        const waterTimeSec = frameNow * 0.001;
        pondWaterShaderMat.uniforms.uTime.value = waterTimeSec;
        oceanWaterShaderMat.uniforms.uTime.value = waterTimeSec;
        for (let i = 0; i < pondRippleMeshes.length; i++) {
          const item = pondRippleMeshes[i];
          const rs = 0.94 + Math.sin(frameNow * 0.0028 + item.phase) * 0.08;
          item.mesh.scale.set(rs, rs, 1);
        }
        for (let i = 0; i < jumpPadRings.length; i++) {
          const jp = jumpPadRings[i];
          const t = ((frameNow * 0.0018 + jp.phase) % 1);
          jp.ring.position.y = 8 + t * 28;
          const sc = 0.75 + t * 0.45;
          jp.ring.scale.set(sc, sc, 1);
        }
        for (let i = 0; i < campfireFlames.length; i++) {
          const cf = campfireFlames[i];
          const sc = 0.85 + Math.sin(frameNow * 0.014 + cf.phase) * 0.22;
          cf.mesh.scale.set(1, sc, 1);
        }
        updateLandmarks3D(landmarkAnimHandles, frameNow, dt);

        // Victory Lap Fireworks!
        if (curState.victoryPhase && frameNow - lastVictoryFirework > 380) {
          lastVictoryFirework = frameNow;
          const champ = curState.players?.find(p => p.id === curState.victoryPhase.winnerId);
          const fx = (champ?.x || smoothCamTarget.x) + (Math.random() - 0.5) * 180;
          const fz = (champ?.y || smoothCamTarget.z) + (Math.random() - 0.5) * 180;
          const colors = [0xfacc15, 0x38bdf8, 0x4ade80, 0xf43f5e, 0xc084fc];
          spawnBurst(fx, 65, fz, colors[Math.floor(Math.random() * colors.length)], 12, 190, 170);
        }

        // ---- D. Sync Crates & Barrels (With Tight Viewport Distance Culling!) ----
        const labelZoomFactor = Math.max(1, smoothCamOffset.height / 470);
        const propCullSq = (940 * labelZoomFactor) ** 2;
        const activeCrateIds = new Set();
        (curState.obstacles || []).forEach(ob => {
          if (ob.type !== 'crate') return;
          activeCrateIds.add(ob.id);
          const cx = ob.x + ob.w / 2;
          const cz = ob.y + ob.h / 2;
          const inView = ((cx - smoothCamTarget.x) ** 2 + (cz - smoothCamTarget.z) ** 2) < propCullSq;
          let entry = crateMap.get(ob.id);
          if (!entry) {
            if (!inView) return; // Lazy create only when in view!
            const built = createDetailedCrateMesh(crateMatFull, crateFrameMat, crateBracketMat, unitBoxGeo);
            dynamicGroup.add(built.group);
            entry = { mesh: built.group, plankMeshes: built.plankMeshes, curMat: crateMatFull, x: cx, z: cz, lastHp: ob.hp, shakeTimer: 0 };
            crateMap.set(ob.id, entry);
          }
          entry.mesh.visible = inView;
          if (!inView) {
            entry.lastHp = ob.hp;
            return;
          }
          // Hit recoil shake + wood chip splinters when damaged!
          if (ob.hp < entry.lastHp) {
            entry.shakeTimer = 0.18;
            spawnBurst(cx, 26, cz, 0xd97706, 5, 125, 280, false);
            spawnBurst(cx, 22, cz, 0xfef08a, 3, 95, 240, false);
            if (!sfxMutedRef?.current && Math.hypot(cx - smoothCamTarget.x, cz - smoothCamTarget.z) < 850) {
              survival3DSfx.playCrateHit();
            }
          }
          entry.lastHp = ob.hp;

          const hpRatio = Math.max(0.15, Math.min(1, ob.hp / (ob.maxHp || 60)));
          const scale = 0.62 + 0.38 * hpRatio;
          const h = 48 * scale;
          let jx = 0;
          let jz = 0;
          if (entry.shakeTimer > 0) {
            entry.shakeTimer = Math.max(0, entry.shakeTimer - dt);
            const intensity = entry.shakeTimer / 0.18;
            jx = (Math.random() - 0.5) * 8 * intensity;
            jz = (Math.random() - 0.5) * 8 * intensity;
            entry.mesh.rotation.z = (Math.random() - 0.5) * 0.24 * intensity;
            entry.mesh.rotation.x = (Math.random() - 0.5) * 0.24 * intensity;
            entry.mesh.scale.set(ob.w * scale * (1 + 0.08 * intensity), h * (1 - 0.06 * intensity), ob.h * scale * (1 + 0.08 * intensity));
          } else {
            entry.mesh.rotation.set(0, 0, 0);
            entry.mesh.scale.set(ob.w * scale, h, ob.h * scale);
          }
          entry.mesh.position.set(cx + jx, h / 2, cz + jz);
          const targetCrateMat = hpRatio > 0.65 ? crateMatFull : hpRatio > 0.35 ? crateMatDamaged : crateMatCritical;
          if (entry.curMat !== targetCrateMat) {
            entry.curMat = targetCrateMat;
            entry.plankMeshes.forEach(pm => { pm.material = targetCrateMat; });
          }
        });
        for (const [id, entry] of crateMap.entries()) {
          if (!activeCrateIds.has(id)) {
            // Explosive animated crate shatter: tumbling 3D wooden planks + golden dust ring + splinter crunch!
            spawnBurst(entry.x, 22, entry.z, 0xc2702c, 14, 210, 310, true);
            spawnBurst(entry.x, 26, entry.z, 0xfef08a, 7, 160, 230, false);
            spawnSmokePuff(entry.x, 18, entry.z, 0xd6d3d1, 1.65, 0.52);
            spawnShockwave(entry.x, entry.z, 76, 0xfde68a);
            if (!sfxMutedRef?.current && Math.hypot(entry.x - smoothCamTarget.x, entry.z - smoothCamTarget.z) < 920) {
              survival3DSfx.playCrateBreak();
            }
            dynamicGroup.remove(entry.mesh);
            crateMap.delete(id);
          }
        }

        const activeBarrelIds = new Set();
        (curState.circularObstacles || []).forEach(cob => {
          if (cob.type !== 'barrel') return;
          activeBarrelIds.add(cob.id);
          const inView = ((cob.x - smoothCamTarget.x) ** 2 + (cob.y - smoothCamTarget.z) ** 2) < propCullSq;
          let entry = barrelMap.get(cob.id);
          if (!entry) {
            if (!inView) return; // Lazy create only when in view!
            const grp = createDetailedBarrelMesh(barrelGeo, barrelRingGeo, barrelMat, barrelCapMat, barrelSteelRingMat);
            grp.position.set(cob.x, 0, cob.y);
            dynamicGroup.add(grp);
            entry = { mesh: grp, x: cob.x, z: cob.y };
            barrelMap.set(cob.id, entry);
          }
          entry.mesh.visible = inView;
        });
        for (const [id, entry] of barrelMap.entries()) {
          if (!activeBarrelIds.has(id)) {
            spawnExplosion3D(entry.x, entry.z, 160);
            dynamicGroup.remove(entry.mesh);
            barrelMap.delete(id);
          }
        }

        // ---- E. Sync Ground Loot (Proximity-Only Compact Labels + Anti-Overlap Stacking!) ----
        const activeLootIds = new Set();
        const lootBob = Math.sin(frameNow * 0.0042) * 3.8;
        const lootCullRadiusSq = (760 * labelZoomFactor) ** 2;
        const labelFocusX = myPlayer?.isAlive ? localPredicted.x : smoothCamTarget.x;
        const labelFocusZ = myPlayer?.isAlive ? localPredicted.y : smoothCamTarget.z;
        const PROXIMITY_SHOW_DIST = 235; // ~7.5 units: labels appear smoothly only when nearby!
        const nearbyLabeled = [];

        (curState.loot || []).forEach(item => {
          activeLootIds.add(item.id);
          const dSq = (item.x - smoothCamTarget.x) ** 2 + (item.y - smoothCamTarget.z) ** 2;
          const inView = dSq < lootCullRadiusSq;
          let entry = lootMap.get(item.id);
          if (!entry) {
            if (!inView) return; // Lazy create only when in view
            const created = assetLib.createLootMesh(item);
            created.group.position.set(item.x, 0, item.y);
            dynamicGroup.add(created.group);
            entry = { ...created, x: item.x, z: item.y };
            lootMap.set(item.id, entry);
          }
          if (inView) {
            entry.group.visible = true;
            entry.propPivot.position.y = 16 + lootBob;
            entry.propPivot.rotation.y += 1.65 * dt;
            if (entry.labelSprite && entry.labelMat) {
              const distToFocus = Math.hypot(item.x - labelFocusX, item.y - labelFocusZ);
              if (distToFocus < PROXIMITY_SHOW_DIST && !isThemeSelect) {
                const alpha = Math.min(1, Math.max(0, (PROXIMITY_SHOW_DIST - distToFocus) / 68));
                entry.labelSprite.visible = alpha > 0.03;
                entry.labelMat.opacity = alpha;
                const compactScale = Math.min(1.22, Math.max(0.92, labelZoomFactor * 0.88));
                entry.labelSprite.scale.set(44 * compactScale, 9.5 * compactScale, 1);
                nearbyLabeled.push({ entry, dist: distToFocus, x: item.x, z: item.y });
              } else {
                entry.labelSprite.visible = false;
                entry.labelMat.opacity = 0;
              }
            }
          } else {
            entry.group.visible = false;
          }
        });

        // Anti-overlap stacking pass so nearby ground item labels NEVER collide!
        if (nearbyLabeled.length > 0) {
          nearbyLabeled.sort((a, b) => a.dist - b.dist);
          const placed = [];
          for (let i = 0; i < nearbyLabeled.length; i++) {
            const cur = nearbyLabeled[i];
            let stackLevel = 0;
            let xNudge = 0;
            for (let j = 0; j < placed.length; j++) {
              const prev = placed[j];
              const dx = cur.x + xNudge - prev.px;
              const dz = cur.z - prev.pz;
              if (Math.abs(dx) < 48 && Math.abs(dz) < 34) {
                stackLevel = Math.max(stackLevel, prev.level + 1);
                xNudge += (dx >= 0 ? 10 : -10);
              }
            }
            cur.entry.labelSprite.position.set(xNudge, 31 + stackLevel * 12.5, 0);
            placed.push({ px: cur.x + xNudge, pz: cur.z, level: stackLevel });
          }
        }

        for (const [id, entry] of lootMap.entries()) {
          if (!activeLootIds.has(id)) {
            dynamicGroup.remove(entry.group);
            entry.labelMat?.dispose();
            lootMap.delete(id);
          }
        }

        // ---- E2. Sync Electric 3D Scooters (Feature A) ----
        const activeScooterIds = new Set();
        (curState.scooters || []).forEach(sc => {
          activeScooterIds.add(sc.id);
          let entry = scooterMap.get(sc.id);
          if (!entry) {
            const mesh = createScooterMesh(sc.color);
            mesh.position.set(sc.x, 0, sc.y);
            mesh.rotation.y = -(sc.angle || 0);
            dynamicGroup.add(mesh);
            entry = { mesh, x: sc.x, z: sc.y, angle: sc.angle || 0 };
            scooterMap.set(sc.id, entry);
          }
          const riderIsSelf = sc.riderId === curMyId && myPlayer?.isAlive;
          if (riderIsSelf) {
            entry.x = localPredicted.x;
            entry.z = localPredicted.y;
          } else {
            const sAlpha = 1 - Math.exp(-16 * dt);
            entry.x += (sc.x - entry.x) * sAlpha;
            entry.z += (sc.y - entry.z) * sAlpha;
          }
          entry.angle = lerpAngle(entry.angle, sc.angle || 0, 1 - Math.exp(-14 * dt));
          const riderObj = sc.riderId ? curState.players?.find(pl => pl.id === sc.riderId) : null;
          let scBridgeLift = 0;
          if (Array.isArray(curState.bridges)) {
            for (let bi = 0; bi < curState.bridges.length; bi++) {
              const br = curState.bridges[bi];
              if (entry.x >= br.x && entry.x <= br.x + br.w && entry.z >= br.y && entry.z <= br.y + br.h) {
                scBridgeLift = br.style === 'bosphorus' ? 10 : 6.5;
                break;
              }
            }
          }
          entry.mesh.position.set(entry.x, (riderObj?.z || 0) + scBridgeLift, entry.z);
          entry.mesh.rotation.y = -entry.angle;
        });
        for (const [id, entry] of scooterMap.entries()) {
          if (!activeScooterIds.has(id)) {
            dynamicGroup.remove(entry.mesh);
            scooterMap.delete(id);
          }
        }

        // ---- E3. Sync Parachute Airdrops (Feature 4) ----
        const activeAirdropIds = new Set();
        (curState.airdrops || []).forEach(drop => {
          activeAirdropIds.add(drop.id);
          let entry = airdropMap.get(drop.id);
          if (!entry) {
            const built = createAirdropMesh();
            built.root.position.set(drop.x, 0, drop.y);
            dynamicGroup.add(built.root);
            entry = { ...built, z: drop.z };
            airdropMap.set(drop.id, entry);
          }
          entry.z += (drop.z - entry.z) * (1 - Math.exp(-12 * dt));
          entry.crateGroup.position.y = entry.z;
          entry.chuteGroup.visible = !drop.landed;
          if (!drop.landed) {
            entry.chuteGroup.rotation.z = Math.sin(frameNow * 0.004) * 0.14;
          }
          entry.beam.visible = !drop.opened;
          entry.landRing.visible = !drop.opened;
          entry.crateGroup.scale.setScalar(drop.opened ? 0.68 : 1.0);
        });
        for (const [id, entry] of airdropMap.entries()) {
          if (!activeAirdropIds.has(id)) {
            dynamicGroup.remove(entry.root);
            airdropMap.delete(id);
          }
        }

        // ---- E4. Sync Smoke Clouds (Feature 5) ----
        const activeSmokeIds = new Set();
        (curState.smokeClouds || []).forEach(sc => {
          activeSmokeIds.add(sc.id);
          let entry = smokeCloudMap.get(sc.id);
          if (!entry) {
            const sg = new THREE.Group();
            const meshes = [];
            const puffs = [
              { x: 0, y: 12, z: 0, r: 0.96, rot: 0 },
              { x: -0.22, y: 26, z: -0.14, r: 0.84, rot: 1.1 },
              { x: 0.24, y: 38, z: 0.16, r: 0.78, rot: 2.3 },
              { x: 0.04, y: 50, z: -0.06, r: 0.68, rot: 3.7 }
            ];
            puffs.forEach(pf => {
              const m = new THREE.Mesh(sharedCloudPuffGeo, smokeCoreMat);
              m.rotation.x = -Math.PI / 2;
              m.rotation.z = pf.rot;
              m.position.set(sc.radius * pf.x, pf.y, sc.radius * pf.z);
              m.scale.set(sc.radius * pf.r, sc.radius * pf.r, 1);
              m.renderOrder = 6;
              sg.add(m);
              meshes.push(m);
            });
            sg.position.set(sc.x, 0, sc.y);
            dynamicGroup.add(sg);
            entry = { group: sg, meshes, isSelfInside: false };
            smokeCloudMap.set(sc.id, entry);
          }
          const selfInsideSmoke = myPlayer?.isAlive && ((localPredicted.x - sc.x) ** 2 + (localPredicted.y - sc.y) ** 2 < (sc.radius * 0.94) ** 2);
          if (selfInsideSmoke !== entry.isSelfInside) {
            entry.isSelfInside = selfInsideSmoke;
            entry.meshes.forEach(m => { m.material = selfInsideSmoke ? smokeSelfInsideMat : smokeCoreMat; });
          }
          const pulse = 1 + Math.sin(frameNow * 0.004) * 0.03;
          entry.group.scale.set(pulse, 1, pulse);
        });
        for (const [id, entry] of smokeCloudMap.entries()) {
          if (!activeSmokeIds.has(id)) {
            dynamicGroup.remove(entry.group);
            smokeCloudMap.delete(id);
          }
        }

        // ---- E5. Sync Bombardment Warning Zone & Falling 3D Aerial Missiles (Feature 7) ----
        const activeShellIds = new Set();
        if (curState.bombardment) {
          const bm = curState.bombardment;
          bombZoneGroup.visible = true;
          bombZoneGroup.position.set(bm.x, 0, bm.y);
          bombZoneGroup.scale.set(bm.radius, 1, bm.radius);
          const pulse = (Math.sin(frameNow * 0.015) + 1) * 0.5;
          bombDiscMat.opacity = bm.state === 'active' ? (0.20 + pulse * 0.14) : (0.14 + pulse * 0.16);
          bombRingMat.opacity = 0.65 + pulse * 0.35;

          (bm.shells || []).forEach(sh => {
            activeShellIds.add(sh.id);
            let sEntry = shellMap.get(sh.id);
            if (!sEntry) {
              const sg = new THREE.Group();
              const builtMissile = createMissileMesh();
              builtMissile.group.scale.setScalar(1.18);
              const markRingMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
              const mark = new THREE.Mesh(
                new THREE.RingGeometry(sh.impactRadius * 0.84, sh.impactRadius, 28),
                markRingMat
              );
              mark.rotation.x = -Math.PI / 2;
              mark.position.y = 3.2;

              const lockRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
              const lockRing = new THREE.Mesh(
                new THREE.RingGeometry(sh.impactRadius * 0.9, sh.impactRadius, 28),
                lockRingMat
              );
              lockRing.rotation.x = -Math.PI / 2;
              lockRing.position.y = 3.5;

              sg.add(builtMissile.group, mark, lockRing);
              sg.position.set(sh.x, 0, sh.y);
              dynamicGroup.add(sg);
              sEntry = {
                group: sg,
                body: builtMissile.group,
                flameOuter: builtMissile.flameOuter,
                lockRing,
                markRingMat,
                lockRingMat,
                x: sh.x,
                z: sh.z,
                yWorld: sh.y,
                smokeTimer: 0
              };
              shellMap.set(sh.id, sEntry);
            }
            // Smooth diving interpolation from sky down to impact point along a dramatic slight slant!
            sEntry.z += (sh.z - sEntry.z) * (1 - Math.exp(-18 * dt));
            const heightY = Math.max(10, sEntry.z);
            const slantX = heightY * 0.18;
            const slantZ = -heightY * 0.12;
            sEntry.body.position.set(slantX, heightY, slantZ);
            sEntry.body.rotation.z = 0.18;
            sEntry.body.rotation.x = 0.12;
            const flameFlicker = 0.8 + Math.random() * 0.45;
            sEntry.flameOuter.scale.set(1, flameFlicker, 1);

            // Tightening red target-lock ring on the ground as missile nears impact!
            const prog = Math.max(0.08, Math.min(1, sEntry.z / 640));
            sEntry.lockRing.scale.set(prog, prog, 1);

            // Emit billowing rocket smoke exhaust puffs along the missile dive path!
            sEntry.smokeTimer += dt;
            if (sEntry.smokeTimer >= 0.036 && heightY > 24) {
              sEntry.smokeTimer = 0;
              spawnSmokePuff(sEntry.x + slantX, heightY + 34, sEntry.yWorld + slantZ, 0xe2e8f0, 1.55, 0.58);
              spawnSmokePuff(sEntry.x + slantX, heightY + 24, sEntry.yWorld + slantZ, 0xf97316, 0.95, 0.25);
            }
          });
        } else {
          bombZoneGroup.visible = false;
        }
        for (const [id, sEntry] of shellMap.entries()) {
          if (!activeShellIds.has(id)) {
            dynamicGroup.remove(sEntry.group);
            sEntry.markRingMat?.dispose();
            sEntry.lockRingMat?.dispose();
            shellMap.delete(id);
          }
        }

        // ---- F. Sync Cute Animated Chibi Characters (Natural Walk, Scooter Stance, Jump Arc & Emotes!) ----
        const activePlayerIds = new Set();
        (curState.players || []).forEach(p => {
          activePlayerIds.add(p.id);
          const isSelf = p.id === curMyId;
          let entry = playerMap.get(p.id);
          if (!entry) {
            const rig = createPlayerRig(p, isSelf, assetLib);
            dynamicGroup.add(rig.root);
            entry = { rig, x: p.x, z: p.y, yHeight: p.z || 0, angle: p.angle || 0, swayPhase: Math.random() * Math.PI * 2 };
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
            entry.angle = lerpAngle(entry.angle, localAimAngle, 1 - Math.exp(-26 * dt));
          } else {
            const oAlpha = 1 - Math.exp(-16 * dt);
            entry.x += (p.x - entry.x) * oAlpha;
            entry.z += (p.y - entry.z) * oAlpha;
            entry.angle = lerpAngle(entry.angle, p.angle || 0, oAlpha);
          }
          entry.yHeight += ((p.z || 0) - entry.yHeight) * (1 - Math.exp(-18 * dt));

          // Stealth check (bushes, natural clouds & tactical smoke clouds)
          let insideBush = false;
          if (Array.isArray(curState.bushes)) {
            for (const b of curState.bushes) {
              if ((entry.x - b.x) ** 2 + (entry.z - b.y) ** 2 < b.radius * b.radius) {
                insideBush = true;
                break;
              }
            }
          }
          let insideCloud = Boolean(p.inCloud);
          if (!insideCloud && Array.isArray(curState.clouds)) {
            for (const c of curState.clouds) {
              if ((entry.x - c.x) ** 2 + (entry.z - c.y) ** 2 < (c.radius * 0.92) ** 2) {
                insideCloud = true;
                break;
              }
            }
          }
          const concealed = !p.isParachuting && (insideBush || insideCloud);
          // Spectators can see everyone! Alive players can't see concealed enemies unless shooting
          if (concealed && !isSelf && myPlayer?.isAlive && !p.isShooting) {
            rig.root.visible = false;
            return;
          }
          rig.root.visible = true;

          const targetAlpha = (concealed && isSelf) ? 0.55 : 1.0;
          for (let m = 0; m < rig.stealthMaterials.length; m++) {
            rig.stealthMaterials[m].opacity = targetAlpha;
          }

          const stepDx = entry.x - rig.prevX;
          const stepDz = entry.z - rig.prevZ;
          const movedDist = Math.hypot(stepDx, stepDz);
          rig.prevX = entry.x;
          rig.prevZ = entry.z;

          const speedPerSec = movedDist / Math.max(0.004, dt);
          const onScooter = Boolean(p.scooterId);
          const isParachuting = Boolean(p.isParachuting);
          const targetRunBlend = (onScooter || isParachuting) ? 0 : Math.min(1, speedPerSec / 110);
          rig.runBlend += (targetRunBlend - rig.runBlend) * Math.min(1, 14 * dt);

          if (movedDist > 0.35) {
            const travelAngle = Math.atan2(stepDz, stepDx);
            rig.moveAngle = lerpAngle(rig.moveAngle, travelAngle, 1 - Math.exp(-14 * dt));
            rig.walkPhase += movedDist * 0.19;

            rig.dustTimer += dt;
            if (rig.dustTimer >= (onScooter ? 0.08 : 0.18) && (rig.runBlend > 0.35 || onScooter) && entry.yHeight < 10) {
              rig.dustTimer = 0;
              spawnFootstepPuff(entry.x, entry.z, Boolean((isSelf && inWaterFinal) || p.inWater), onScooter && speedPerSec > 320);
            }
          } else {
            rig.moveAngle = lerpAngle(rig.moveAngle, entry.angle, 1 - Math.exp(-6 * dt));
          }

          const rideLift = onScooter ? 10 : 0;
          let bridgeDeckLift = 0;
          if (Array.isArray(curState.bridges)) {
            for (let bi = 0; bi < curState.bridges.length; bi++) {
              const br = curState.bridges[bi];
              if (entry.x >= br.x && entry.x <= br.x + br.w && entry.z >= br.y && entry.z <= br.y + br.h) {
                bridgeDeckLift = br.style === 'bosphorus' ? 10 : 6.5;
                break;
              }
            }
          }
          rig.root.position.set(entry.x, entry.yHeight + rideLift + bridgeDeckLift, entry.z);
          rig.lowerBodyPivot.rotation.y = -rig.moveAngle;
          rig.upperBodyPivot.rotation.y = onScooter ? -rig.moveAngle : -entry.angle;

          if (isParachuting) {
            // Soft floating parachute glide with gentle pendulum sway & dangling legs!
            rig.parachuteGroup.visible = true;
            rig.landTargetRing.visible = true;
            const sway = Math.sin(frameNow * 0.0042 + (entry.swayPhase || 0)) * 0.14;
            rig.parachuteGroup.rotation.z = sway;
            rig.parachuteGroup.rotation.x = Math.cos(frameNow * 0.0034 + (entry.swayPhase || 0)) * 0.07;

            rig.leftLegHip.rotation.z = 0.24 + sway * 0.45;
            rig.rightLegHip.rotation.z = -0.22 - sway * 0.45;
            rig.leftLegHip.position.y = 12;
            rig.rightLegHip.position.y = 12;

            rig.torsoPivot.position.y = 11;
            rig.torsoPivot.rotation.z = sway * 0.48;
            rig.torsoPivot.rotation.x = 0;
            rig.scarfTail.rotation.z = 0.45 + Math.sin(frameNow * 0.012 + (entry.swayPhase || 0)) * 0.22;
            rig.headPivot.rotation.z = 0;

            rig.landTargetRing.position.y = 1.2 - (entry.yHeight + rideLift + bridgeDeckLift);
            const ringScale = 0.65 + Math.min(1, entry.yHeight / 520) * 0.72;
            rig.landTargetRing.scale.set(ringScale, ringScale, 1);

            rig.contactShadow.position.y = 0.4 - (entry.yHeight + rideLift + bridgeDeckLift);
            const shadowScale = Math.max(0.28, 1 - entry.yHeight * 0.0014);
            rig.contactShadow.scale.set(shadowScale, shadowScale, 1);
          } else {
            rig.parachuteGroup.visible = false;
            rig.landTargetRing.visible = false;

            // Restored smooth, lively natural walking stride
            const stride = Math.sin(rig.walkPhase) * 0.72 * rig.runBlend;
            rig.leftLegHip.rotation.z = stride;
            rig.rightLegHip.rotation.z = -stride;
            rig.leftLegHip.position.y = 12 + Math.max(0, Math.cos(rig.walkPhase)) * 3.2 * rig.runBlend;
            rig.rightLegHip.position.y = 12 + Math.max(0, -Math.cos(rig.walkPhase)) * 3.2 * rig.runBlend;

            // Natural torso bounce, lean, emote hop & idle breathing
            const idleBreath = Math.sin(frameNow * 0.0042) * (1 - rig.runBlend);
            const runBounce = Math.abs(Math.sin(rig.walkPhase)) * 4.2 * rig.runBlend;
            const emoteBounce = p.activeEmote ? Math.abs(Math.sin(frameNow * 0.015)) * 9 : 0;
            rig.torsoPivot.position.y = 11 + runBounce + idleBreath * 0.8 + emoteBounce;
            rig.torsoPivot.rotation.z = onScooter ? -0.14 : (-0.13 * rig.runBlend);
            rig.torsoPivot.rotation.x = Math.cos(rig.walkPhase) * 0.08 * rig.runBlend;
            rig.scarfTail.rotation.z = 0.28 + Math.sin(rig.walkPhase * 2) * 0.25 * (onScooter ? 1.2 : rig.runBlend) + Math.sin(frameNow * 0.005) * 0.08;
            rig.headPivot.rotation.z = 0.08 * rig.runBlend;

            // Keep contact shadow grounded below even during Jump Pad flights!
            rig.contactShadow.position.y = 0.4 - (entry.yHeight + rideLift);
            const shadowScale = Math.max(0.35, 1 - runBounce * 0.035 - entry.yHeight * 0.003);
            rig.contactShadow.scale.set(shadowScale, shadowScale, 1);
          }

          // Armor Vest, Helmet & Hats
          if ((p.vestLevel || 0) > 0) {
            rig.vestMesh.visible = true;
            rig.vestMat.color.setHex(p.vestLevel === 3 ? 0xfbbf24 : p.vestLevel === 2 ? 0x38bdf8 : 0x64748b);
          } else {
            rig.vestMesh.visible = false;
          }
          const hasHelmet = (p.helmetLevel || 0) > 0;
          rig.helmetMesh.visible = hasHelmet;
          rig.hairCap.visible = !hasHelmet;
          if (rig.hatGroup) rig.hatGroup.position.y = hasHelmet ? 11.4 : 9.2;
          if (hasHelmet) {
            rig.helmetMat.color.setHex(p.helmetLevel === 3 ? 0xfbbf24 : p.helmetLevel === 2 ? 0x38bdf8 : 0x64748b);
          }

          // Active Weapon / Gadgets (hidden while riding scooter or parachuting!)
          const activeW = p.weapons ? p.weapons[p.activeSlot] : null;
          const activeKey = (onScooter || isParachuting)
            ? null
            : p.activeSlot === 'grenade'
            ? 'grenade'
            : p.activeSlot === 'smoke'
            ? 'smoke'
            : p.activeSlot === 'impulse'
            ? 'impulse'
            : (activeW && !activeW.isMelee ? activeW.id : null);

          Object.entries(rig.weaponMeshes).forEach(([k, mesh]) => {
            mesh.visible = k === activeKey;
          });

          // Crisp 3D Muzzle Flash & Weapon Kickback Recoil
          if (rig.recoilOffset > 0.05) {
            rig.recoilOffset *= Math.exp(-22 * dt);
          } else {
            rig.recoilOffset = 0;
          }
          rig.weaponGroup.position.x = 6 - rig.recoilOffset;
          if (rig.muzzleFlashTimer > 0 && activeKey && activeKey !== 'grenade' && activeKey !== 'smoke' && activeKey !== 'impulse') {
            rig.muzzleFlashTimer = Math.max(0, rig.muzzleFlashTimer - dt);
            rig.muzzleFlash.visible = true;
            const muzzleX = activeKey === 'awm' ? 60 : activeKey === 'mosin' ? 54 : activeKey === 'rpg' ? 50 : activeKey === 'm9' ? 28 : activeKey === 'mp5' ? 38 : 47;
            rig.muzzleFlash.position.x = muzzleX;
            rig.muzzleFlash.rotation.x = Math.random() * Math.PI * 2;
            const mfScale = (activeKey === 'awm' || activeKey === 'm870' || activeKey === 'rpg') ? (1.15 + Math.random() * 0.45) : (0.75 + Math.random() * 0.35);
            rig.muzzleFlash.scale.setScalar(mfScale);
          } else {
            rig.muzzleFlash.visible = false;
            rig.muzzleFlashTimer = 0;
          }

          if (isParachuting) {
            // Arms reach gently upward/outward holding parachute harness cords!
            rig.rightArm.shoulder.rotation.y = 0.35;
            rig.leftArm.shoulder.rotation.y = -0.35;
            rig.rightArm.shoulder.position.x = 2;
            rig.leftArm.shoulder.position.x = 2;
          } else if (onScooter) {
            // Both arms reach forward to grip scooter handlebar!
            rig.rightArm.shoulder.rotation.y = 0.15;
            rig.leftArm.shoulder.rotation.y = -0.15;
            rig.rightArm.shoulder.position.x = 6;
            rig.leftArm.shoulder.position.x = 6;
          } else if (!activeKey) {
            const punchPush = p.isPunching ? 11 : 0;
            const armSwing = Math.sin(rig.walkPhase) * 0.55 * rig.runBlend;
            rig.rightArm.shoulder.rotation.y = armSwing;
            rig.leftArm.shoulder.rotation.y = -armSwing;
            rig.rightArm.shoulder.position.x = p.lastMeleePunchHand === 1 ? punchPush : 0;
            rig.leftArm.shoulder.position.x = p.lastMeleePunchHand === -1 ? punchPush : 0;
          } else {
            rig.rightArm.shoulder.rotation.y = 0.12;
            rig.leftArm.shoulder.rotation.y = -0.35;
            rig.rightArm.shoulder.position.x = 2;
            rig.leftArm.shoulder.position.x = 7;
          }

          // Golden shield bubble, reload ring, water ring
          rig.shieldBubble.visible = Boolean(p.isInvulnerable);
          if (rig.shieldBubble.visible) {
            const bs = 1 + Math.sin(frameNow * 0.008) * 0.04;
            rig.shieldBubble.scale.set(bs, bs, bs);
            rig.shieldBubble.rotation.y += 1.2 * dt;
          }

          const isReloading = Boolean(activeW?.isReloading && activeW.reloadEndTime > nowMs);
          rig.reloadRing.visible = isReloading;
          if (isReloading) {
            const s = 0.92 + Math.sin(frameNow * 0.012) * 0.1;
            rig.reloadRing.scale.set(s, s, 1);
          }

          rig.waterRing.visible = Boolean((isSelf && inWaterFinal) || p.inWater) && entry.yHeight < 5;
          if (rig.waterRing.visible) {
            const ws = 0.9 + Math.sin(frameNow * 0.008) * 0.15;
            rig.waterRing.scale.set(ws, ws, 1);
          }

          // Floating Emote Bubble (Feature 8)
          if (p.activeEmote) {
            rig.emoteSprite.visible = true;
            if (rig.lastEmoteId !== p.activeEmote.id) {
              rig.lastEmoteId = p.activeEmote.id;
              rig.drawEmote(p.activeEmote.icon, p.activeEmote.label);
            }
            rig.emoteSprite.position.y = 95 + Math.sin(frameNow * 0.01) * 5;
          } else {
            rig.emoteSprite.visible = false;
            rig.lastEmoteId = null;
          }

          // Zoom-readable player nameplate scaling
          rig.nameplate.sprite.scale.set(78 * Math.min(1.5, labelZoomFactor), 22 * Math.min(1.5, labelZoomFactor), 1);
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
            entry.rig.nameplate.mat.dispose();
            entry.rig.emoteTex?.dispose();
            entry.rig.emoteMat?.dispose();
            playerMap.delete(id);
          }
        }

        // ---- G. Sync Pooled Glowing Tapered Tracers & Smoking RPG Rockets ----
        const bullets = curState.bullets || [];
        for (let i = 0; i < BULLET_POOL_SIZE; i++) {
          const slot = bulletPool[i];
          if (i < bullets.length) {
            const b = bullets[i];
            slot.mesh.visible = true;
            const wantRocket = Boolean(b.isExplosive);
            if (wantRocket !== slot.isRocket) {
              slot.isRocket = wantRocket;
              slot.coreMesh.geometry = wantRocket ? rocketGeo : bulletCoreGeo;
            }
            slot.mesh.position.set(b.x, 24, b.y);
            slot.mesh.rotation.y = -Math.atan2(b.vy, b.vx);

            if (wantRocket) {
              slot.coreMesh.scale.set(1.25, 1.25, 1.25);
              slot.coreMat.color.setHex(0xf97316).multiplyScalar(1.9);
              slot.tailMesh.scale.set(1.65, 1.8, 1.8);
              slot.tailMesh.position.x = -22;
              slot.tailMat.color.setHex(0xfacc15).multiplyScalar(1.75);
              slot.tailMat.opacity = 0.92;
              if (Math.random() < 0.58) {
                spawnSmokePuff(b.x, 24, b.y, 0xe2e8f0, 1.2, 0.45);
              }
            } else {
              const isSniper = b.weaponId === 'awm' || b.weaponId === 'mosin';
              const isShotgun = b.weaponId === 'm870';
              const tailLen = isSniper ? 2.35 : isShotgun ? 0.55 : b.weaponId === 'm9' ? 0.78 : 1.15;
              const coreScale = isSniper ? 1.25 : isShotgun ? 0.9 : 1.0;
              slot.coreMesh.scale.set(coreScale, coreScale, coreScale);
              slot.coreMat.color.setHex(b.hasRicocheted ? 0xffffff : 0xfef9c3).multiplyScalar(1.85);
              slot.tailMesh.scale.set(tailLen, isSniper ? 1.35 : 1.0, isSniper ? 1.35 : 1.0);
              slot.tailMesh.position.x = -14 * tailLen;
              slot.tailMat.color.set(b.hasRicocheted ? '#38bdf8' : (b.color || '#f59e0b')).multiplyScalar(1.55);
              slot.tailMat.opacity = isSniper ? 0.88 : 0.76;
            }
          } else {
            slot.mesh.visible = false;
          }
        }

        // ---- H. Sync Thrown 3D Grenades (Frag, Smoke, Impulse!) ----
        const activeGrenadeIds = new Set();
        (curState.thrownGrenades || []).forEach(g => {
          activeGrenadeIds.add(g.id);
          let entry = grenadeMap.get(g.id);
          if (!entry) {
            const gg = new THREE.Group();
            const gGeo = g.kind === 'smoke' ? smokeCanGeo : g.kind === 'impulse' ? impulseOrbGeo : grenadeGeo;
            const gMat = g.kind === 'smoke' ? smokeProjMat : g.kind === 'impulse' ? impulseProjMat : fragMat;
            const ringCol = g.kind === 'smoke' ? 0xe2e8f0 : g.kind === 'impulse' ? 0x22d3ee : 0xef4444;

            const body = new THREE.Mesh(gGeo, gMat);
            gg.add(body);

            const r = g.radius || 130;
            const ringMat = new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.48 });
            const ring = new THREE.Mesh(new THREE.RingGeometry(r - 6, r, 32), ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 2.6;
            gg.add(ring);

            const fill = new THREE.Mesh(
              new THREE.CircleGeometry(r, 28),
              new THREE.MeshBasicMaterial({ color: ringCol, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
            );
            fill.rotation.x = -Math.PI / 2;
            fill.position.y = 2.3;
            gg.add(fill);

            dynamicGroup.add(gg);
            entry = { group: gg, body, ring, ringMat, fill, kind: g.kind || 'frag', x: g.x, z: g.y, radius: r };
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
            if (entry.kind === 'frag') spawnExplosion3D(entry.x, entry.z, entry.radius || 130);
            else if (entry.kind === 'impulse') spawnShockwave(entry.x, entry.z, entry.radius || 175, 0x22d3ee);
            else spawnShockwave(entry.x, entry.z, entry.radius || 185, 0xe2e8f0);
            dynamicGroup.remove(entry.group);
            entry.ringMat.dispose();
            grenadeMap.delete(id);
          }
        }

        // ---- I. 3D Grenade Aim Preview (Frag / Smoke / Impulse) ----
        const activeGSlot = myPlayer?.isAlive && !myPlayer.scooterId
          ? (myPlayer.activeSlot === 'grenade' && (myPlayer.grenades || 0) > 0
            ? 'frag'
            : myPlayer.activeSlot === 'smoke' && (myPlayer.smokeGrenades || 0) > 0
            ? 'smoke'
            : myPlayer.activeSlot === 'impulse' && (myPlayer.impulseGrenades || 0) > 0
            ? 'impulse'
            : null)
          : null;

        grenadePreviewGroup.visible = Boolean(activeGSlot);
        arcLine.visible = Boolean(activeGSlot);
        if (activeGSlot) {
          const previewRadius = activeGSlot === 'smoke' ? 185 : activeGSlot === 'impulse' ? 175 : 130;
          const previewCol = activeGSlot === 'smoke' ? 0xe2e8f0 : activeGSlot === 'impulse' ? 0x22d3ee : 0xef4444;
          previewDiscMat.color.setHex(previewCol);
          previewRingMat.color.setHex(previewCol);
          arcMat.color.setHex(activeGSlot === 'impulse' ? 0x22d3ee : activeGSlot === 'smoke' ? 0xffffff : 0xfde047);
          previewBlastDisc.scale.set(previewRadius, previewRadius, 1);
          previewBlastRing.scale.set(previewRadius, previewRadius, 1);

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
            posAttr.setXYZ(i, localPredicted.x + (tx - localPredicted.x) * t, 16 + Math.sin(t * Math.PI) * 95, localPredicted.y + (tz - localPredicted.y) * t);
          }
          posAttr.needsUpdate = true;
        }

        // ---- J. Soft Translucent Textured Atmospheric Clouds & Ground Cloud Shadows! ----
        const cloudCullSq = (1350 * labelZoomFactor) ** 2;
        (curState.clouds || []).forEach((c, cIdx) => {
          const inView = ((c.x - smoothCamTarget.x) ** 2 + (c.y - smoothCamTarget.z) ** 2) < cloudCullSq;
          let entry = cloudMap.get(c.id);
          if (!entry) {
            if (!inView) return;
            const cg = new THREE.Group();
            const wispMeshes = [];

            // 1. Soft drifting cloud shadow directly on the diorama ground (y = 1.6)
            const gShadow = new THREE.Mesh(sharedCloudPuffGeo, cloudGroundShadowMat);
            gShadow.rotation.x = -Math.PI / 2;
            gShadow.position.set(18, 1.6, 14);
            gShadow.scale.set(c.radius * 1.05, c.radius * 1.05, 1);
            gShadow.renderOrder = 2;
            cg.add(gShadow);

            // 2. Single ultra-subtle translucent cloud wisp (opacity: 0.14 — never obstructs battlefield visibility!)
            const m = new THREE.Mesh(sharedCloudPuffGeo, cloudWispMat);
            m.rotation.x = -Math.PI / 2;
            m.rotation.z = cIdx * 0.9;
            m.position.set(0, 118, 0);
            m.scale.set(c.radius * 1.02, c.radius * 1.02, 1);
            m.renderOrder = 6;
            cg.add(m);
            wispMeshes.push(m);

            dynamicGroup.add(cg);
            entry = { group: cg, wispMeshes, isSelfInside: false };
            cloudMap.set(c.id, entry);
          }

          entry.group.visible = inView;
          if (!inView) return;
          entry.group.position.set(c.x, 0, c.y);
          // Gentle slow atmospheric drift
          entry.wispMeshes[0].rotation.z += 0.022 * dt;

          const selfInsideThis = myPlayer?.isAlive && ((localPredicted.x - c.x) ** 2 + (localPredicted.y - c.y) ** 2 < (c.radius * 0.94) ** 2);
          if (selfInsideThis !== entry.isSelfInside) {
            entry.isSelfInside = selfInsideThis;
            entry.wispMeshes.forEach(m => { m.material = selfInsideThis ? cloudSelfInsideWispMat : cloudWispMat; });
          }
        });

        // ---- K. Full Crimson Out-of-Zone Filter + Random Target Circle (Single Low-Overdraw Pass!) ----
        if (curState.mode === 'battle_royale' && curState.zone) {
          const z = curState.zone;
          const r = Math.max(10, z.currentRadius);
          const pulse = (Math.sin(frameNow * 0.005) + 1) * 0.5;

          zoneOuterGroundMesh.visible = true;
          zoneOuterGroundMesh.position.set(z.x, 2.4, z.y);
          zoneOuterGroundMesh.scale.set(r, r, 1);
          zoneOuterGroundMat.opacity = 0.34 + pulse * 0.07;

          zoneWallMesh.visible = true;
          zoneWallMesh.position.set(z.x, 90, z.y);
          zoneWallMesh.scale.set(r, 1, r);
          zoneWallMat.opacity = 0.24 + pulse * 0.09;

          zoneEdgeRing.visible = true;
          zoneEdgeRing.position.set(z.x, 2.6, z.y);
          zoneEdgeRing.scale.set(r, r, 1);

          if (z.targetRadius && z.targetRadius < z.currentRadius) {
            zoneTargetRing.visible = true;
            zoneTargetRing.position.set(z.targetX ?? z.x, 2.4, z.targetY ?? z.y);
            zoneTargetRing.scale.set(z.targetRadius, z.targetRadius, 1);
          } else {
            zoneTargetRing.visible = false;
          }
        } else {
          zoneOuterGroundMesh.visible = false;
          zoneWallMesh.visible = false;
          zoneEdgeRing.visible = false;
          zoneTargetRing.visible = false;
        }

        // ---- L. Update Zero-Allocation Particle Pools ----
        if (flashLight.intensity > 0.05) flashLight.intensity *= Math.exp(-9 * dt);
        else flashLight.intensity = 0;

        for (let i = 0; i < debrisPool.length; i++) {
          const pt = debrisPool[i];
          if (!pt.active) continue;
          pt.life -= dt;
          if (pt.life <= 0) {
            pt.active = false;
            pt.mesh.visible = false;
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
          } else {
            pt.mesh.position.x += pt.vx * dt;
            pt.mesh.position.y += pt.vy * dt;
            pt.mesh.position.z += pt.vz * dt;
            const expand = 0.65 + (1 - ratio) * 1.1;
            pt.mesh.scale.set(expand, expand * 0.65, expand);
            pt.mat.opacity = ratio * pt.startOp;
          }
        }
        for (let i = 0; i < fireballPool.length; i++) {
          const fb = fireballPool[i];
          if (!fb.active) continue;
          fb.life -= dt;
          if (fb.life <= 0) { fb.active = false; fb.mesh.visible = false; continue; }
          const ratio = fb.life / fb.maxLife;
          const s = fb.targetScale * (1.15 - ratio * 0.85);
          fb.mesh.scale.set(s, s * 0.85, s);
          fb.mat.opacity = ratio * 0.88;
        }
        for (let i = 0; i < shockPool.length; i++) {
          const sw = shockPool[i];
          if (!sw.active) continue;
          sw.life -= dt;
          if (sw.life <= 0) { sw.active = false; sw.mesh.visible = false; continue; }
          const ratio = sw.life / sw.maxLife;
          const s = sw.targetScale * (1.05 - ratio * 0.9);
          sw.mesh.scale.set(s, s, 1);
          sw.mat.opacity = ratio * 0.92;
        }
        for (let i = 0; i < craterPool.length; i++) {
          const cr = craterPool[i];
          if (!cr.active) continue;
          cr.life -= dt;
          if (cr.life <= 0) { cr.active = false; cr.mesh.visible = false; continue; }
          cr.mat.opacity = (cr.life / cr.maxLife) * 0.52;
        }

        // ---- M. Lightweight CSS Vignette ----
        if (overlayRef.current) {
          let shadow = '';
          if (damageFlash > 0.01) {
            shadow = `inset 0 0 130px rgba(220, 38, 38, ${damageFlash.toFixed(2)})`;
            damageFlash = Math.max(0, damageFlash - 1.4 * dt);
          } else if (curState.mode === 'battle_royale' && curState.zone && myPlayer?.isAlive &&
            Math.hypot(localPredicted.x - curState.zone.x, localPredicted.y - curState.zone.y) > curState.zone.currentRadius) {
            const p = 0.45 + (Math.sin(frameNow * 0.007) + 1) * 0.16;
            shadow = `inset 0 0 150px rgba(220, 38, 38, ${p.toFixed(2)})`;
          } else if (myPlayer?.isAlive && myPlayer.hp <= 40) {
            const p = 0.3 + (Math.sin(frameNow * 0.006) + 1) * 0.18;
            shadow = `inset 0 0 110px rgba(185, 28, 28, ${p.toFixed(2)})`;
          } else if (localIsWet) {
            shadow = `inset 0 0 120px rgba(2, 132, 199, ${inWaterFinal ? '0.45' : '0.25'})`;
          } else if (myPlayer?.inCloud) {
            shadow = 'inset 0 0 140px rgba(241, 245, 249, 0.55)';
          }
          overlayRef.current.style.boxShadow = shadow;
        }

        // ---- N. Throttled 2D Minimap Redraw (~10Hz) ----
        if (frameNow - lastMinimapTime > 100) {
          lastMinimapTime = frameNow;
          drawMinimap(curState, myPlayer, localPredicted.x, localPredicted.y);
        }

        if (composer) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
        window.__survival3dPerf = {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          quality,
          isSafari: IS_SAFARI
        };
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
      window.removeEventListener('survival3d_events', handleServerEvents);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('wheel', handleSpectatorWheel);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeLandmarks3D(landmarkAnimHandles);
      assetLib.dispose();
      envRenderTarget.dispose();
      if (composer) composer.dispose();
      if (composerRT) composerRT.dispose();
      [grassTex, concreteTex, crateTex, barrelTex, floorTex, cobbleTex, dirtTex, asphaltTex, cloudWispTex, cloudShadowTex].forEach(t => t.dispose());
      [grassDetail, concreteDetail, crateDetail, containerDetail, barrelDetail, asphaltDetail].forEach(d => { d.bumpMap.dispose(); d.roughnessMap.dispose(); });
      [crateMatFull, crateMatDamaged, crateMatCritical, crateFrameMat, crateBracketMat, barrelSteelRingMat, cloudWispMat, cloudSelfInsideWispMat, cloudGroundShadowMat, smokeCoreMat, smokeSelfInsideMat, pondWaterShaderMat, oceanWaterShaderMat, pondShoreMat, moteMat, birdMat, snowCapMat, containerFrameMat, grassTuftMat, pebbleMat].forEach(m => m.dispose());
      [moteGeo, wingGeo, plankGeo, craterGeo, bulletCoreGeo, bulletTailGeo, sharedPineConeGeo, sharedCactusGeo, sharedGrassTuftGeo, sharedPebbleGeo, barrelRingGeo].forEach(g => g.dispose());
      treeCanopyMats.forEach(m => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [externalStateRef, keysDownRef, mobileMoveRef, spectatorFollowIdRef, sfxMutedRef, quality, activeThemeId]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 select-none cursor-crosshair">
      {/* Three.js WebGL Mount */}
      <div ref={mountRef} className="relative w-full h-full" />

      {/* Smooth Instant Loading Veil (eliminates raw blue blank screen on startup!) */}
      {!worldReady && !webglError && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 text-white">
          <div className="w-11 h-11 rounded-full border-4 border-emerald-400 border-t-transparent animate-spin" />
          <div className="font-heading font-black text-base tracking-wide text-emerald-300">
            Survival 3D Adası Hazırlanıyor...
          </div>
          <div className="text-xs text-slate-400">Harita, gölgeler ve 3D modeller yükleniyor</div>
        </div>
      )}

      {/* Helpful WebGL Error Banner */}
      {webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-6 pointer-events-auto bg-slate-950/85 backdrop-blur-sm">
          <div className="max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center shadow-2xl">
            <div className="text-3xl mb-2">⚠️</div>
            <h3 className="font-heading font-black text-base text-white mb-2">3D Görüntü Başlatılamadı</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}

      {/* Lightweight GPU-free Vignette Overlay */}
      <div
        ref={overlayRef}
        className="pointer-events-none fixed inset-0 z-10 transition-shadow duration-75"
      />

      {/* Tactical 2D Minimap Overlay (Top Right — 45° Chamfered Tactical Frame with Corner Brackets!) */}
      <div className="pointer-events-none fixed top-3 right-3 sm:top-4 sm:right-4 z-20 font-hud">
        <div className="hud-chamfer-radar p-[1.5px] bg-gradient-to-br from-cyan-400/80 via-white/30 to-amber-400/60 shadow-[0_10px_28px_rgba(0,0,0,0.72)]">
          <div
            className="hud-chamfer-radar hud-brackets relative overflow-hidden bg-[#060b14]/92"
            style={{ '--hud-bracket': '#22d3ee' }}
          >
            <canvas ref={minimapRef} width={144} height={144} className="block" />
            <div className="absolute bottom-0 left-0 right-0 px-2 py-0.5 bg-gradient-to-t from-[#04070f]/95 to-transparent flex items-center justify-between">
              <span className="text-[9px] font-bold tracking-[0.18em] uppercase text-cyan-300 hud-text-shadow">
                3D RADAR
              </span>
              <span className="w-1.5 h-1.5 bg-emerald-400 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(Survival3DCanvas);
