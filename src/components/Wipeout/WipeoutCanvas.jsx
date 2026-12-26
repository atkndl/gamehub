import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createThemeResources, buildThemeScenery, createWipeoutRunnerRig } from './wipeoutThemes';
import { wipeoutSfx } from './wipeoutAudio';

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function makeMysteryBoxTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#facc15');
  g.addColorStop(1, '#f97316');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.font = '900 78px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function WipeoutCanvas({ stateRef, staticRef, myPlayerId, themeId, previewThemeId, sfxMutedRef }) {
  const mountRef = useRef(null);
  const myIdRef = useRef(myPlayerId);
  useEffect(() => { myIdRef.current = myPlayerId; }, [myPlayerId]);

  const activeTheme = previewThemeId || themeId || 'carnival';

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSafari = typeof navigator !== 'undefined' && /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSafari,
      alpha: false,
      powerPreference: isSafari ? 'low-power' : 'default'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSafari ? 1.25 : 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = activeTheme === 'synthwave' ? 1.12 : 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const themeRes = createThemeResources(activeTheme);
    scene.background = new THREE.Color(themeRes.skyHex);
    scene.fog = new THREE.FogExp2(themeRes.fogHex, activeTheme === 'synthwave' ? 0.0024 : 0.0018);

    // PMREMGenerator + RoomEnvironment for rich stylized diorama ambient reflections!
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = activeTheme === 'synthwave' ? 0.38 : 0.56;
    pmremGenerator.dispose();
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 620);
    camera.position.set(0, 22, 26);

    const hemiLight = new THREE.HemisphereLight(themeRes.hemiSky, themeRes.hemiGround, themeRes.hemiInt * 0.9);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(themeRes.sunColor, themeRes.sunInt * 1.1);
    dirLight.position.set(45, 85, 35);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 260;
    const sc = 48;
    dirLight.shadow.camera.left = -sc;
    dirLight.shadow.camera.right = sc;
    dirLight.shadow.camera.top = sc;
    dirLight.shadow.camera.bottom = -sc;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.03;
    scene.add(dirLight);
    scene.add(dirLight.target);

    const courseGroup = new THREE.Group();
    const sceneryGroup = new THREE.Group();
    const dynamicGroup = new THREE.Group();
    scene.add(sceneryGroup, courseGroup, dynamicGroup);

    const sceneryAnim = buildThemeScenery(activeTheme, themeRes, sceneryGroup);

    // Dynamic Obstacle & Entity Registries
    let builtCourseSession = null;
    const sweeperMeshes = [];
    const pendulumMeshes = [];
    const pusherMeshes = [];
    const turntableMeshes = [];
    const rollerMeshes = [];
    const checkpointArches = [];
    const bouncePadMeshes = [];

    const breakTileMap = new Map();
    const skillBoxMap = new Map();
    const bananaMap = new Map();
    const playerMap = new Map();

    // Shared Dynamic Geometries / PBR Materials
    const boxTex = makeMysteryBoxTexture();
    const skillBoxGeo = new THREE.BoxGeometry(1.95, 1.95, 1.95);
    const skillBoxMat = new THREE.MeshStandardMaterial({ map: boxTex, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.38, metalness: 0.18 });
    const bananaGeo = new THREE.TorusGeometry(0.65, 0.24, 6, 12, Math.PI * 1.15);
    const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.2, roughness: 0.45, metalness: 0.05 });
    const breakTileGeo = new THREE.BoxGeometry(1, 0.75, 1);

    // Pooled Burst Particles (Confetti, Stars, Snowflakes, Sparks — zero GC!)
    const partGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const particlePool = [];
    for (let i = 0; i < 110; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(partGeo, mat);
      m.visible = false;
      dynamicGroup.add(m);
      particlePool.push({ active: false, mesh: m, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }
    let partCursor = 0;
    const spawnParticles = (x, y, z, colors, count = 14, speed = 12) => {
      for (let i = 0; i < count; i++) {
        const pt = particlePool[partCursor];
        partCursor = (partCursor + 1) % particlePool.length;
        pt.active = true;
        pt.mat.color.setHex(colors[i % colors.length]);
        pt.mat.opacity = 1;
        pt.mesh.position.set(x, y, z);
        pt.mesh.visible = true;
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.8);
        pt.vx = Math.cos(a) * sp;
        pt.vy = 5 + Math.random() * speed * 0.9;
        pt.vz = Math.sin(a) * sp;
        pt.life = 0.55 + Math.random() * 0.45;
        pt.maxLife = pt.life;
      }
    };

    const buildCourseGeometry = (course) => {
      while (courseGroup.children.length > 0) courseGroup.remove(courseGroup.children[0]);
      sweeperMeshes.length = 0;
      pendulumMeshes.length = 0;
      pusherMeshes.length = 0;
      turntableMeshes.length = 0;
      rollerMeshes.length = 0;
      checkpointArches.length = 0;
      bouncePadMeshes.length = 0;

      // 1. Static Platforms & Sloped Ramps
      (course.platforms || []).forEach(pl => {
        const mat = pl.kind === 'ramp'
          ? themeRes.rampMat
          : themeRes.platformMats[pl.colorIdx % themeRes.platformMats.length];

        if (pl.kind === 'ramp' && typeof pl.yEnd === 'number') {
          const dy = pl.yEnd - pl.y;
          const hyp = Math.hypot(pl.d, dy);
          const slopeAngle = Math.atan2(dy, pl.d);
          const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(pl.w, pl.h, hyp), mat);
          rampMesh.position.set(pl.x, (pl.y + pl.yEnd) / 2 - pl.h / 2, pl.z);
          rampMesh.rotation.x = slopeAngle;
          rampMesh.receiveShadow = true;
          courseGroup.add(rampMesh);

          // Side curbs along ramp
          [-pl.w / 2 - 0.35, pl.w / 2 + 0.35].forEach(rx => {
            const curb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, hyp), themeRes.trimMat);
            curb.position.set(pl.x + rx, (pl.y + pl.yEnd) / 2 + 0.4, pl.z);
            curb.rotation.x = slopeAngle;
            courseGroup.add(curb);
          });
        } else {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(pl.w, pl.h, pl.d), mat);
          mesh.position.set(pl.x, pl.y - pl.h / 2, pl.z);
          mesh.receiveShadow = true;
          courseGroup.add(mesh);

          // Stylish side rails on start, checkpoints & finish decks
          if (pl.kind === 'start' || pl.kind === 'checkpoint' || pl.kind === 'finish' || pl.kind === 'arena') {
            [-pl.w / 2 - 0.35, pl.w / 2 + 0.35].forEach(rx => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, pl.d), themeRes.trimMat);
              rail.position.set(pl.x + rx, pl.y + 0.55, pl.z);
              courseGroup.add(rail);
            });
          }
        }
      });

      // 2. Checkpoint Arch Flags (Turn bright emerald when passed!)
      (course.checkpoints || []).forEach(cp => {
        if (cp.index === 0) return;
        const archGrp = new THREE.Group();
        const postGeo = new THREE.CylinderGeometry(0.45, 0.45, 7.5, 8);
        const leftPost = new THREE.Mesh(postGeo, themeRes.checkpointMat);
        leftPost.position.set(-9.2, cp.y + 3.75, cp.z);
        const rightPost = new THREE.Mesh(postGeo, themeRes.checkpointMat);
        rightPost.position.set(9.2, cp.y + 3.75, cp.z);

        const barMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(19, 0.75, 0.75), barMat);
        bar.position.set(0, cp.y + 7.2, cp.z);
        archGrp.add(leftPost, rightPost, bar);
        courseGroup.add(archGrp);
        checkpointArches.push({ cpIndex: cp.index, barMat, activated: false });
      });

      // 3. Bouncy Star / Spring Pads
      (course.bouncePads || []).forEach(bp => {
        const bg = new THREE.Group();
        const coil = new THREE.Mesh(new THREE.CylinderGeometry(bp.radius * 0.52, bp.radius * 0.65, 0.9, 10), themeRes.trimMat);
        coil.position.y = 0.45;
        const topGeo = activeTheme === 'voxel'
          ? new THREE.BoxGeometry(bp.radius * 1.65, 0.65, bp.radius * 1.65)
          : new THREE.CylinderGeometry(bp.radius, bp.radius * 0.9, 0.65, activeTheme === 'carnival' ? 5 : 14);
        const top = new THREE.Mesh(topGeo, themeRes.bouncePadMat);
        top.position.y = 1.05;
        bg.add(coil, top);
        bg.position.set(bp.x, bp.y - 0.15, bp.z);
        courseGroup.add(bg);
        bouncePadMeshes.push({ group: bg, top, baseY: 1.05, pulse: 0 });
      });

      // 4. Spinning Sweeper Hubs & Arms
      (course.sweepers || []).forEach(sw => {
        const hub = new THREE.Group();
        hub.position.set(sw.x, sw.y, sw.z);
        const center = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 3.2, 12), themeRes.obstacleAccentMat);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, sw.length * 2, 10), themeRes.obstaclePrimaryMat);
        arm.rotation.z = Math.PI / 2;
        arm.castShadow = true;
        // Cushioned end caps
        [-sw.length, sw.length].forEach(ex => {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), themeRes.obstacleAccentMat);
          cap.position.x = ex;
          hub.add(cap);
        });
        hub.add(center, arm);
        courseGroup.add(hub);
        sweeperMeshes.push({ mesh: hub, data: sw });
      });

      // 5. Giant Swinging Pendulums (Frames + Swinging Wrecking Balls / Hammers / Cones!)
      (course.pendulums || []).forEach(pd => {
        // Support gantry frame
        const postGeo = new THREE.BoxGeometry(1.1, 14.5, 1.1);
        const lp = new THREE.Mesh(postGeo, themeRes.trimMat);
        lp.position.set(-7.5, pd.pivotY - 5.8, pd.z);
        const rp = new THREE.Mesh(postGeo, themeRes.trimMat);
        rp.position.set(7.5, pd.pivotY - 5.8, pd.z);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.2, 1.2), themeRes.trimMat);
        beam.position.set(0, pd.pivotY + 0.5, pd.z);
        courseGroup.add(lp, rp, beam);

        const pivot = new THREE.Group();
        pivot.position.set(pd.x, pd.pivotY, pd.z);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, pd.armLen, 8), themeRes.obstacleAccentMat);
        rod.position.y = -pd.armLen / 2;
        const ballGeo = activeTheme === 'voxel'
          ? new THREE.BoxGeometry(pd.ballRadius * 1.8, pd.ballRadius * 1.8, pd.ballRadius * 1.8)
          : activeTheme === 'cardboard'
          ? new THREE.ConeGeometry(pd.ballRadius * 1.15, pd.ballRadius * 2.2, 7)
          : new THREE.SphereGeometry(pd.ballRadius, 14, 12);
        const ball = new THREE.Mesh(ballGeo, themeRes.obstaclePrimaryMat);
        ball.position.y = -pd.armLen;
        ball.castShadow = true;
        pivot.add(rod, ball);
        courseGroup.add(pivot);
        pendulumMeshes.push({ pivot, data: pd });
      });

      // 6. Rhythmic Wall Punchers
      (course.pushers || []).forEach(pu => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, pu.depth + 0.8), themeRes.trimMat);
        housing.position.set(pu.baseX + pu.side * 1.2, pu.y, pu.z);
        courseGroup.add(housing);

        const piston = new THREE.Mesh(new THREE.BoxGeometry(pu.width, 2.6, pu.depth), themeRes.obstaclePrimaryMat);
        piston.position.set(pu.baseX, pu.y, pu.z);
        piston.castShadow = true;
        courseGroup.add(piston);
        pusherMeshes.push({ mesh: piston, data: pu });
      });

      // 7. Rotating Turntable Discs
      (course.turntables || []).forEach(tt => {
        const disc = new THREE.Group();
        disc.position.set(tt.x, tt.y - 0.6, tt.z);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(tt.radius, tt.radius, 1.2, 24), themeRes.turntableMat);
        cyl.receiveShadow = true;
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(tt.radius * 1.8, 0.14, 0.85), themeRes.trimMat);
        cross1.position.y = 0.65;
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, tt.radius * 1.8), themeRes.trimMat);
        cross2.position.y = 0.65;
        disc.add(cyl, cross1, cross2);
        courseGroup.add(disc);
        turntableMeshes.push({ mesh: disc, data: tt });
      });

      // 8. Giant Rolling Barrels / Cylinders on Ramp
      (course.rollers || []).forEach(rl => {
        const geo = new THREE.CylinderGeometry(rl.radius, rl.radius, rl.width, activeTheme === 'cardboard' ? 12 : 14);
        geo.rotateZ(Math.PI / 2);
        const mesh = new THREE.Mesh(geo, themeRes.obstaclePrimaryMat);
        mesh.castShadow = true;
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(rl.radius + 0.08, rl.radius + 0.08, 0.8, 12), themeRes.obstacleAccentMat);
        ring.rotation.z = Math.PI / 2;
        mesh.add(ring);
        courseGroup.add(mesh);
        rollerMeshes.push({ mesh, data: rl });
      });

      // 9. Giant FINISH Archway & Banner!
      const fy = course.finishY || 11.5;
      const fz = course.finishZ || -305.5;
      const arch = new THREE.Group();
      const colGeo = new THREE.CylinderGeometry(1.1, 1.3, 14, 10);
      const lCol = new THREE.Mesh(colGeo, themeRes.finishArchMat);
      lCol.position.set(-9.5, fy + 7, fz);
      const rCol = new THREE.Mesh(colGeo, themeRes.finishArchMat);
      rCol.position.set(9.5, fy + 7, fz);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(9.6, 1.15, 8, 24, Math.PI), themeRes.finishArchMat);
      crown.position.set(0, fy + 12.5, fz);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 3.4), themeRes.finishBannerMat);
      sign.position.set(0, fy + 14.5, fz + 1.25);
      arch.add(lCol, rCol, crown, sign);
      courseGroup.add(arch);
    };

    // Listen to Wipeout server events for particles & audio!
    const handleEvents = (e) => {
      const evts = e.detail;
      if (!Array.isArray(evts)) return;
      const audioOn = !sfxMutedRef?.current;
      const meId = myIdRef.current;

      evts.forEach(evt => {
        if (evt.type === 'jump') {
          spawnParticles(evt.x, evt.y + 0.2, evt.z, [0xffffff, 0xfef08a], 6, 6);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playJump();
        } else if (evt.type === 'bounce') {
          spawnParticles(evt.x, evt.y + 0.5, evt.z, [0xfacc15, 0x38bdf8, 0xf472b6], 14, 14);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playBounce();
        } else if (evt.type === 'knock' || evt.type === 'banana_slip') {
          spawnParticles(evt.x, evt.y + 1.2, evt.z, [0xf97316, 0xfacc15, 0xffffff], 14, 15);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playKnock();
        } else if (evt.type === 'tile_break') {
          spawnParticles(evt.x, evt.y, evt.z, [0xf472b6, 0xfef08a, 0xffffff], 10, 10);
        } else if (evt.type === 'checkpoint') {
          spawnParticles(evt.x, evt.y + 2, evt.z, [0x4ade80, 0xfacc15, 0x38bdf8], 16, 13);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playCheckpoint();
        } else if (evt.type === 'fall_respawn') {
          spawnParticles(evt.x, evt.y + 1, evt.z, [0x38bdf8, 0xffffff], 12, 10);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playFall();
        } else if (evt.type === 'skill_pickup') {
          spawnParticles(evt.x, evt.y + 0.5, evt.z, [0xfacc15, 0xf97316, 0xffffff], 14, 12);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playSkillPickup();
        } else if (evt.type === 'skill_push') {
          spawnParticles(evt.x, evt.y + 1.2, evt.z, [0xf97316, 0xfef08a, 0xef4444], 22, 20);
          if (audioOn) wipeoutSfx.playSkillUse('push');
        } else if (evt.type === 'skill_freeze') {
          spawnParticles(evt.x, evt.y + 1.5, evt.z, [0x38bdf8, 0xbae6fd, 0xffffff], 20, 14);
          if (audioOn) wipeoutSfx.playSkillUse('freeze');
        } else if (evt.type === 'skill_banana') {
          if (audioOn && evt.playerId === meId) wipeoutSfx.playSkillUse('banana');
        } else if (evt.type === 'skill_turbo') {
          spawnParticles(evt.x, evt.y + 1, evt.z, [0xa855f7, 0xfacc15, 0x38bdf8], 18, 16);
          if (audioOn && evt.playerId === meId) wipeoutSfx.playSkillUse('turbo');
        } else if (evt.type === 'player_finish') {
          spawnParticles(evt.x, evt.y + 3, evt.z, [0xfacc15, 0xf43f5e, 0x38bdf8, 0x4ade80], 30, 19);
          if (audioOn) wipeoutSfx.playFinishFanfare();
        } else if (evt.type === 'race_go') {
          if (audioOn) wipeoutSfx.playCountdownBeep(true);
        }
      });
    };
    window.addEventListener('wipeout3d_events', handleEvents);

    const handleResize = () => {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    // Main Render Loop (Capped 60fps + Hidden-Tab Pause!)
    let running = true;
    let animId = null;
    let lastTime = performance.now();
    const camPos = new THREE.Vector3(0, 22, 26);
    const camLook = new THREE.Vector3(0, 4, -20);

    const animate = (now) => {
      if (!running) return;
      animId = requestAnimationFrame(animate);
      if (document.hidden) { lastTime = now; return; }
      const rawDt = (now - lastTime) / 1000;
      if (rawDt < 1 / 64) return;
      lastTime = now;
      const dt = Math.min(0.05, rawDt);

      const course = staticRef?.current;
      const st = stateRef?.current;

      if (course && builtCourseSession !== course.sessionId) {
        builtCourseSession = course.sessionId;
        buildCourseGeometry(course);
      }

      const simTime = st?.simTime ?? (now * 0.001);

      // Animate Scenery (Windmills, Pinwheels, Gears, Floating Islands & Balloons!)
      for (let i = 0; i < sceneryAnim.spinners.length; i++) {
        const sp = sceneryAnim.spinners[i];
        sp.mesh.rotation[sp.axis] += sp.speed * dt;
      }
      for (let i = 0; i < sceneryAnim.bobbers.length; i++) {
        const bb = sceneryAnim.bobbers[i];
        bb.mesh.position.y = bb.baseY + Math.sin(now * 0.0015 + bb.phase) * bb.amp;
      }

      // Animate Dynamic Obstacles from deterministic simTime
      for (let i = 0; i < sweeperMeshes.length; i++) {
        const sw = sweeperMeshes[i];
        sw.mesh.rotation.y = -(simTime * sw.data.speed + sw.data.phase);
      }
      for (let i = 0; i < pendulumMeshes.length; i++) {
        const pd = pendulumMeshes[i];
        pd.pivot.rotation.z = Math.sin(simTime * pd.data.speed + pd.data.phase) * pd.data.maxAngle;
      }
      for (let i = 0; i < pusherMeshes.length; i++) {
        const pu = pusherMeshes[i];
        const ext = Math.max(0, Math.sin(simTime * pu.data.speed + pu.data.phase)) ** 2;
        pu.mesh.position.x = pu.data.baseX - pu.data.side * (ext * pu.data.reach);
      }
      for (let i = 0; i < turntableMeshes.length; i++) {
        const tt = turntableMeshes[i];
        tt.mesh.rotation.y = -simTime * tt.data.speed;
      }
      for (let i = 0; i < rollerMeshes.length; i++) {
        const rl = rollerMeshes[i];
        const d = rl.data;
        const span = d.zEnd - d.zStart;
        const frac = ((simTime * d.speed / span) + d.phase) % 1;
        const rz = d.zStart + frac * span;
        const rampT = Math.max(0, Math.min(1, (-272 - rz) / 30));
        const ry = 4.5 + 7.0 * rampT + d.radius;
        rl.mesh.position.set(d.laneX, ry, rz);
        rl.mesh.rotation.x = frac * Math.PI * 10;
      }

      if (st) {
        // Sync Breaking Tiles
        const activeTileIds = new Set();
        (st.breakTiles || []).forEach(bt => {
          activeTileIds.add(bt.id);
          let mesh = breakTileMap.get(bt.id);
          if (!mesh) {
            mesh = new THREE.Mesh(breakTileGeo, themeRes.tileSolidMat);
            mesh.scale.set(bt.w, 1, bt.d);
            mesh.receiveShadow = true;
            dynamicGroup.add(mesh);
            breakTileMap.set(bt.id, mesh);
          }
          if (bt.state === 'broken') {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            mesh.material = bt.state === 'shaking' ? themeRes.tileShakeMat : themeRes.tileSolidMat;
            const jx = bt.state === 'shaking' ? (Math.random() - 0.5) * 0.35 : 0;
            const jz = bt.state === 'shaking' ? (Math.random() - 0.5) * 0.35 : 0;
            mesh.position.set(bt.x + jx, bt.y - 0.38, bt.z + jz);
          }
        });
        for (const [id, m] of breakTileMap.entries()) {
          if (!activeTileIds.has(id)) { dynamicGroup.remove(m); breakTileMap.delete(id); }
        }

        // Sync Mystery Skill Boxes (?)
        const activeSbIds = new Set();
        (st.skillBoxes || []).forEach(sb => {
          activeSbIds.add(sb.id);
          let mesh = skillBoxMap.get(sb.id);
          if (!mesh) {
            mesh = new THREE.Mesh(skillBoxGeo, skillBoxMat);
            dynamicGroup.add(mesh);
            skillBoxMap.set(sb.id, mesh);
          }
          mesh.visible = Boolean(sb.active);
          if (sb.active) {
            mesh.position.set(sb.x, sb.y + Math.sin(now * 0.005 + sb.z) * 0.45, sb.z);
            mesh.rotation.y += 1.9 * dt;
            mesh.rotation.x = Math.sin(now * 0.003) * 0.25;
          }
        });
        for (const [id, m] of skillBoxMap.entries()) {
          if (!activeSbIds.has(id)) { dynamicGroup.remove(m); skillBoxMap.delete(id); }
        }

        // Sync Dropped Banana Traps
        const activeBanIds = new Set();
        (st.bananaTraps || []).forEach(ban => {
          activeBanIds.add(ban.id);
          let mesh = bananaMap.get(ban.id);
          if (!mesh) {
            mesh = new THREE.Mesh(bananaGeo, bananaMat);
            mesh.rotation.x = Math.PI / 2;
            dynamicGroup.add(mesh);
            bananaMap.set(ban.id, mesh);
          }
          mesh.position.set(ban.x, ban.y, ban.z);
          mesh.rotation.z += 2.2 * dt;
        });
        for (const [id, m] of bananaMap.entries()) {
          if (!activeBanIds.has(id)) { dynamicGroup.remove(m); bananaMap.delete(id); }
        }

        // Sync Runners (Smooth Interpolation + Bouncy Walk Animation!)
        const activePIds = new Set();
        let myEntry = null;
        let myCp = 0;

        (st.players || []).forEach(p => {
          activePIds.add(p.id);
          const isSelf = p.id === myIdRef.current;
          if (isSelf) myCp = p.checkpointIndex || 0;

          let entry = playerMap.get(p.id);
          if (!entry) {
            entry = createWipeoutRunnerRig(p, isSelf, themeRes);
            dynamicGroup.add(entry.root);
            playerMap.set(p.id, entry);
          }
          if (isSelf) myEntry = entry;

          const snapDist = Math.hypot(p.x - entry.x, p.y - entry.y, p.z - entry.z);
          const alpha = snapDist > 12 ? 1 : (1 - Math.exp(-18 * dt));
          entry.x += (p.x - entry.x) * alpha;
          entry.y += (p.y - entry.y) * alpha;
          entry.z += (p.z - entry.z) * alpha;
          entry.facing = lerpAngle(entry.facing, p.facing || Math.PI, 1 - Math.exp(-15 * dt));

          entry.root.position.set(entry.x, entry.y, entry.z);
          entry.bodyPivot.rotation.y = entry.facing;

          const spd = Math.hypot(p.vx || 0, p.vz || 0);
          if (p.grounded && spd > 0.6) {
            entry.walkPhase += spd * dt * 1.15;
            const swing = Math.sin(entry.walkPhase) * 0.78;
            entry.leftLeg.rotation.x = swing;
            entry.rightLeg.rotation.x = -swing;
            entry.bodyPivot.position.y = Math.abs(Math.sin(entry.walkPhase)) * 0.25;
            entry.bodyPivot.rotation.z = Math.cos(entry.walkPhase) * 0.1;
          } else if (!p.grounded) {
            entry.leftLeg.rotation.x = 0.55;
            entry.rightLeg.rotation.x = -0.45;
            entry.bodyPivot.rotation.z = p.isStunned ? Math.sin(now * 0.03) * 0.6 : 0;
          } else {
            entry.leftLeg.rotation.x *= 0.8;
            entry.rightLeg.rotation.x *= 0.8;
            entry.bodyPivot.position.y = p.finished ? Math.abs(Math.sin(now * 0.01)) * 0.9 : 0;
            entry.bodyPivot.rotation.z = 0;
          }

          entry.iceCube.visible = Boolean(p.isSlowed);
          entry.turboRing.visible = Boolean(p.isTurbo);
          if (entry.turboRing.visible) entry.turboRing.rotation.z += 5 * dt;
        });

        for (const [id, entry] of playerMap.entries()) {
          if (!activePIds.has(id)) {
            dynamicGroup.remove(entry.root);
            entry.nameTex?.dispose();
            entry.nameMat?.dispose();
            playerMap.delete(id);
          }
        }

        // Light up passed Checkpoint Arches bright emerald!
        for (let i = 0; i < checkpointArches.length; i++) {
          const ca = checkpointArches[i];
          if (myCp >= ca.cpIndex && !ca.activated) {
            ca.activated = true;
            ca.barMat.color.setHex(0x4ade80);
          }
        }

        // Camera Controller: Scenic showcase orbit during setup/roulette/finished; crisp 3rd-person chase during countdown/racing!
        if (st.phase === 'setup' || st.phase === 'roulette') {
          const t = now * 0.00028;
          const targetCamX = Math.sin(t) * 44;
          const targetCamZ = -95 + Math.cos(t) * 75;
          camPos.lerp(new THREE.Vector3(targetCamX, 34, targetCamZ), 1 - Math.exp(-3 * dt));
          camLook.lerp(new THREE.Vector3(0, 6, -155), 1 - Math.exp(-3 * dt));
        } else if (st.phase === 'finished') {
          const t = now * 0.0007;
          const fz = course?.finishZ || -305.5;
          const fy = course?.finishY || 11.5;
          camPos.lerp(new THREE.Vector3(Math.sin(t) * 24, fy + 15, fz + 22), 1 - Math.exp(-4 * dt));
          camLook.lerp(new THREE.Vector3(0, fy + 3, fz - 4), 1 - Math.exp(-4 * dt));
        } else if (myEntry) {
          const desiredPos = new THREE.Vector3(myEntry.x * 0.82, Math.max(8, myEntry.y + 13.5), myEntry.z + 21.5);
          const desiredLook = new THREE.Vector3(myEntry.x * 0.9, Math.max(0, myEntry.y + 2.4), myEntry.z - 12);
          camPos.lerp(desiredPos, 1 - Math.exp(-9 * dt));
          camLook.lerp(desiredLook, 1 - Math.exp(-11 * dt));

          // Move directional shadow box smoothly with player
          dirLight.position.set(myEntry.x + 28, myEntry.y + 58, myEntry.z + 24);
          dirLight.target.position.set(myEntry.x, myEntry.y, myEntry.z - 10);
          dirLight.target.updateMatrixWorld();
        }
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      }

      // Update Burst Particles
      for (let i = 0; i < particlePool.length; i++) {
        const pt = particlePool[i];
        if (!pt.active) continue;
        pt.life -= dt;
        if (pt.life <= 0) {
          pt.active = false;
          pt.mesh.visible = false;
          continue;
        }
        pt.vy -= 26 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.rotation.x += 7 * dt;
        pt.mesh.rotation.y += 5 * dt;
        pt.mat.opacity = pt.life / pt.maxLife;
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      running = false;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('wipeout3d_events', handleEvents);
      window.removeEventListener('resize', handleResize);
      themeRes.dispose();
      envRenderTarget.dispose();
      boxTex.dispose();
      skillBoxGeo.dispose();
      skillBoxMat.dispose();
      bananaGeo.dispose();
      bananaMat.dispose();
      breakTileGeo.dispose();
      partGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeTheme, stateRef, staticRef, sfxMutedRef]);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full overflow-hidden select-none" />;
}

export default React.memo(WipeoutCanvas);
