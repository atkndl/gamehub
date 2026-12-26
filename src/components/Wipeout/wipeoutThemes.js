import * as THREE from 'three';
import { getSharedMicroNoiseTexture, createDisplacedGeometry } from '../Survival3D/proceduralAssets';

/**
 * Procedural 3D Visual Theme Builder for Wipeout 3D
 * Faithfully renders all 4 iconic styles with fast GPU-friendly MeshLambertMaterial & CanvasTextures:
 * 1. carnival  — Parti Stadyumu (Bright toy stadium, pastel platforms, cacti islands, balloons, rainbow windmill)
 * 2. synthwave — Neon Siber (Dark cosmic sky, glowing striped retro sunset sun, wireframe mountains, neon grid)
 * 3. voxel     — Voxel Piksel (Blocky clouds, checkerboard & rainbow pixel blocks, pixel gears, blocky runners)
 * 4. cardboard — Karton Origami (Kraft cardboard + tape seams, origami pinwheels, paper balloons, crumpled paper sea)
 */

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createThemeResources(themeId) {
  const disposables = { textures: [], materials: [], geometries: [] };
  const trackTex = (t) => { disposables.textures.push(t); return t; };
  const trackMat = (m) => { disposables.materials.push(m); return m; };
  const micro = getSharedMicroNoiseTexture();

  // Upgraded to tactile PBR MeshStandardMaterial with procedural bump + roughness noise!
  const lambert = (opts = {}) => trackMat(new THREE.MeshStandardMaterial({
    roughness: themeId === 'cardboard' ? 0.88 : themeId === 'synthwave' ? 0.36 : 0.62,
    metalness: themeId === 'synthwave' ? 0.35 : themeId === 'carnival' ? 0.12 : 0.06,
    bumpMap: opts.bumpMap !== undefined ? opts.bumpMap : micro,
    bumpScale: opts.bumpScale ?? (themeId === 'cardboard' ? 0.42 : 0.22),
    roughnessMap: opts.roughnessMap !== undefined ? opts.roughnessMap : micro,
    ...opts
  }));
  const basic = (opts = {}) => trackMat(new THREE.MeshStandardMaterial({
    emissive: opts.color ?? 0xffffff,
    emissiveIntensity: 0.72,
    roughness: 0.35,
    metalness: 0.15,
    ...opts
  }));

  let skyHex = 0x5ec7f8;
  let fogHex = 0x8ad8fa;
  let fogNear = 110;
  let fogFar = 420;
  let hemiSky = 0xffffff;
  let hemiGround = 0xfef3c7;
  let hemiInt = 1.15;
  let sunColor = 0xfff8e7;
  let sunInt = 1.1;

  let platformMats = [];
  let rampMat = null;
  let trimMat = null;
  let checkpointMat = null;
  let obstaclePrimaryMat = null;
  let obstacleAccentMat = null;
  let bouncePadMat = null;
  let tileSolidMat = null;
  let tileShakeMat = null;
  let turntableMat = null;
  let waterMat = null;
  let finishArchMat = null;
  let flatShading = false;
  let runnerStyle = 'bean'; // 'bean' | 'neon' | 'voxel' | 'origami'

  if (themeId === 'synthwave') {
    skyHex = 0x0a051d;
    fogHex = 0x1a0933;
    fogNear = 95;
    fogFar = 380;
    hemiSky = 0xc084fc;
    hemiGround = 0x1e1b4b;
    hemiInt = 0.95;
    sunColor = 0xf472b6;
    sunInt = 1.05;
    runnerStyle = 'neon';

    const makeNeonGridTex = (lineHex) => trackTex(makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0e0f2b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = lineHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.strokeStyle = lineHex + '66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
      ctx.stroke();
    }));

    const cyanGrid = makeNeonGridTex('#22d3ee');
    const pinkGrid = makeNeonGridTex('#ec4899');
    const purpleGrid = makeNeonGridTex('#a855f7');
    cyanGrid.repeat.set(4, 4);
    pinkGrid.repeat.set(4, 4);
    purpleGrid.repeat.set(4, 4);

    platformMats = [
      lambert({ map: cyanGrid, emissive: 0x083344, emissiveIntensity: 0.7 }),
      lambert({ map: pinkGrid, emissive: 0x500724, emissiveIntensity: 0.7 }),
      lambert({ map: purpleGrid, emissive: 0x2e1065, emissiveIntensity: 0.7 }),
      lambert({ map: cyanGrid, emissive: 0x164e63, emissiveIntensity: 0.85 })
    ];
    rampMat = lambert({ map: pinkGrid, emissive: 0x831843, emissiveIntensity: 0.7 });
    trimMat = basic({ color: 0x22d3ee });
    checkpointMat = basic({ color: 0xf472b6 });
    obstaclePrimaryMat = lambert({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.65 });
    obstacleAccentMat = lambert({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.75 });
    bouncePadMat = basic({ color: 0x38bdf8 });
    tileSolidMat = lambert({ color: 0x1e1b4b, emissive: 0x06b6d4, emissiveIntensity: 0.5 });
    tileShakeMat = basic({ color: 0xf43f5e });
    turntableMat = lambert({ map: purpleGrid, emissive: 0x7e22ce, emissiveIntensity: 0.75 });
    waterMat = basic({ color: 0x0b0620 });
    finishArchMat = basic({ color: 0xf472b6 });
  } else if (themeId === 'voxel') {
    skyHex = 0x74d1fc;
    fogHex = 0xa7e3fe;
    hemiSky = 0xffffff;
    hemiGround = 0xbae6fd;
    hemiInt = 1.2;
    sunColor = 0xfffbeb;
    sunInt = 1.1;
    runnerStyle = 'voxel';

    const makeCheckerTex = (c1, c2) => trackTex(makeCanvas(128, 128, (ctx, w, h) => {
      const step = 32;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? c1 : c2;
          ctx.fillRect(x, y, step, step);
        }
      }
    }));

    const blueCheck = makeCheckerTex('#38bdf8', '#f8fafc');
    const pinkCheck = makeCheckerTex('#f472b6', '#fdf2f8');
    const limeCheck = makeCheckerTex('#4ade80', '#dcfce7');
    const rainbowTex = trackTex(makeCanvas(128, 128, (ctx, w, h) => {
      const bands = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#a855f7'];
      const bh = h / bands.length;
      bands.forEach((b, i) => {
        ctx.fillStyle = b;
        ctx.fillRect(0, i * bh, w, bh + 1);
      });
    }));

    blueCheck.repeat.set(3, 3);
    pinkCheck.repeat.set(3, 3);
    limeCheck.repeat.set(3, 3);

    platformMats = [
      lambert({ map: blueCheck }),
      lambert({ map: pinkCheck }),
      lambert({ map: limeCheck }),
      lambert({ map: rainbowTex })
    ];
    rampMat = lambert({ map: rainbowTex });
    trimMat = lambert({ color: 0xfacc15 });
    checkpointMat = lambert({ color: 0x8b5cf6 });
    obstaclePrimaryMat = lambert({ color: 0xf97316 });
    obstacleAccentMat = lambert({ color: 0xfacc15 });
    bouncePadMat = lambert({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.25 });
    tileSolidMat = lambert({ map: pinkCheck });
    tileShakeMat = lambert({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 });
    turntableMat = lambert({ map: blueCheck });
    waterMat = lambert({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.2 });
    finishArchMat = lambert({ map: rainbowTex });
  } else if (themeId === 'cardboard') {
    skyHex = 0xdbeaf2;
    fogHex = 0xe8f0f4;
    hemiSky = 0xfffaf0;
    hemiGround = 0xd6b58c;
    hemiInt = 1.25;
    sunColor = 0xfff5e4;
    sunInt = 0.98;
    flatShading = true;
    runnerStyle = 'origami';

    const makeCardboardTex = (tint = '#cfa273', stripe = '#bc8d5d') => trackTex(makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
      // Corrugated kraft grain ridges
      ctx.fillStyle = stripe;
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(0, y, w, 2);
      }
      // Masking tape seam accent along edge
      ctx.fillStyle = 'rgba(248, 240, 214, 0.72)';
      ctx.fillRect(w - 16, 12, 12, 42);
      ctx.fillRect(10, h - 18, 44, 12);
    }));

    const kraft = makeCardboardTex('#cfa273', '#be8f5e');
    const pastelPink = makeCardboardTex('#f3c4cf', '#dfaab7');
    const pastelBlue = makeCardboardTex('#badcf2', '#9ec5df');
    const pastelYellow = makeCardboardTex('#f5e5a6', '#e0ce88');
    kraft.repeat.set(2, 2);
    pastelPink.repeat.set(2, 2);
    pastelBlue.repeat.set(2, 2);
    pastelYellow.repeat.set(2, 2);

    platformMats = [
      lambert({ map: kraft, flatShading: true }),
      lambert({ map: pastelPink, flatShading: true }),
      lambert({ map: pastelBlue, flatShading: true }),
      lambert({ map: pastelYellow, flatShading: true })
    ];
    rampMat = lambert({ map: kraft, flatShading: true });
    trimMat = lambert({ color: 0xb68655, flatShading: true });
    checkpointMat = lambert({ color: 0xe6c79c, flatShading: true });
    obstaclePrimaryMat = lambert({ color: 0xc28f5c, flatShading: true });
    obstacleAccentMat = lambert({ color: 0xf4a9b8, flatShading: true });
    bouncePadMat = lambert({ color: 0xf3d479, flatShading: true });
    tileSolidMat = lambert({ map: pastelYellow, flatShading: true });
    tileShakeMat = lambert({ color: 0xea7a5c, flatShading: true });
    turntableMat = lambert({ map: pastelBlue, flatShading: true });
    waterMat = lambert({ color: 0x8cc9e8, flatShading: true });
    finishArchMat = lambert({ color: 0xf2a9bc, flatShading: true });
  } else {
    // DEFAULT: 'carnival' — Parti Stadyumu (Reference Image 1!)
    skyHex = 0x56c2f6;
    fogHex = 0x8bd8fa;
    hemiSky = 0xffffff;
    hemiGround = 0xfef3c7;
    hemiInt = 1.22;
    sunColor = 0xfff7dd;
    sunInt = 1.12;
    runnerStyle = 'bean';

    const makePastelTile = (fill, border) => trackTex(makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(14, 14, w - 28, 18);
    }));

    const skyTile = makePastelTile('#5cc8f7', '#38bdf8');
    const pinkTile = makePastelTile('#f9a8d4', '#f472b6');
    const purpleTile = makePastelTile('#c4b5fd', '#a78bfa');
    const yellowTile = makePastelTile('#fde047', '#facc15');
    skyTile.repeat.set(3, 3);
    pinkTile.repeat.set(3, 3);
    purpleTile.repeat.set(3, 3);
    yellowTile.repeat.set(3, 3);

    platformMats = [
      lambert({ map: skyTile }),
      lambert({ map: pinkTile }),
      lambert({ map: purpleTile }),
      lambert({ map: yellowTile })
    ];
    rampMat = lambert({ map: yellowTile });
    trimMat = lambert({ color: 0xfbbf24 });
    checkpointMat = lambert({ color: 0xf472b6 });
    obstaclePrimaryMat = lambert({ color: 0xf472b6 });
    obstacleAccentMat = lambert({ color: 0xfde047 });
    bouncePadMat = lambert({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
    tileSolidMat = lambert({ map: pinkTile });
    tileShakeMat = lambert({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 0.45 });
    turntableMat = lambert({ map: purpleTile });
    waterMat = lambert({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.15 });
    finishArchMat = lambert({ color: 0xfbbf24 });
  }

  // Shared FINISH Banner Texture
  const finishBannerTex = trackTex(makeCanvas(512, 128, (ctx, w, h) => {
    ctx.fillStyle = themeId === 'synthwave' ? '#1e1b4b' : themeId === 'cardboard' ? '#e7c9a1' : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = themeId === 'synthwave' ? '#22d3ee' : themeId === 'cardboard' ? '#b68655' : '#ec4899';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.font = '900 72px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = themeId === 'synthwave' ? '#f472b6' : themeId === 'cardboard' ? '#78350f' : '#e11d48';
    ctx.fillText('FINISH', w / 2, h / 2 + 4);
  }));
  const finishBannerMat = basic({ map: finishBannerTex, side: THREE.DoubleSide });

  return {
    themeId,
    skyHex,
    fogHex,
    fogNear,
    fogFar,
    hemiSky,
    hemiGround,
    hemiInt,
    sunColor,
    sunInt,
    platformMats,
    rampMat,
    trimMat,
    checkpointMat,
    obstaclePrimaryMat,
    obstacleAccentMat,
    bouncePadMat,
    tileSolidMat,
    tileShakeMat,
    turntableMat,
    waterMat,
    finishArchMat,
    finishBannerMat,
    flatShading,
    runnerStyle,
    dispose() {
      disposables.textures.forEach(t => t.dispose());
      disposables.materials.forEach(m => m.dispose());
      disposables.geometries.forEach(g => g.dispose());
    }
  };
}

/**
 * Builds rich background scenery props specific to each of the 4 reference art styles!
 * Returns animHandles so windmills, pinwheels, gears, balloons & clouds gently animate.
 */
export function buildThemeScenery(themeId, themeRes, parentGroup) {
  const animHandles = {
    spinners: [],
    bobbers: []
  };

  const micro = getSharedMicroNoiseTexture();
  const lambert = (opts = {}) => new THREE.MeshStandardMaterial({
    roughness: themeId === 'cardboard' ? 0.88 : 0.68,
    metalness: 0.08,
    bumpMap: micro,
    bumpScale: 0.25,
    roughnessMap: micro,
    flatShading: true,
    ...opts
  });

  // Far-below ocean / floor plane
  const seaPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(650, 720, themeId === 'cardboard' ? 18 : 2, themeId === 'cardboard' ? 18 : 2),
    themeRes.waterMat
  );
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.set(0, -18, -160);
  parentGroup.add(seaPlane);

  if (themeId === 'synthwave') {
    // 1. Iconic Giant Glowing Striped Retro Sunset Sun behind the FINISH arch!
    const sunTex = makeCanvas(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 40, 0, h - 40);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.45, '#fb923c');
      g.addColorStop(0.75, '#ec4899');
      g.addColorStop(1, '#9333ea');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      // Retro horizontal scanline cutouts across lower half of sun!
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 8; i++) {
        const y = h * 0.54 + i * 26;
        ctx.fillRect(0, y, w, 5 + i * 1.8);
      }
    });
    const sunMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(155, 155),
      new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })
    );
    sunMesh.position.set(0, 62, -415);
    parentGroup.add(sunMesh);

    // 2. Wireframe Purple Synthwave Mountain Range on both sides & horizon!
    const mtnMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true });
    const mtnSolidMat = new THREE.MeshBasicMaterial({ color: 0x14082b });
    const mtnSpots = [
      [-115, -70, 52, 46], [115, -90, 56, 48],
      [-125, -185, 62, 55], [125, -210, 58, 52],
      [-105, -310, 64, 58], [108, -320, 66, 60],
      [-55, -370, 46, 36], [58, -365, 48, 38]
    ];
    mtnSpots.forEach(([mx, mz, rad, ht]) => {
      const geo = new THREE.ConeGeometry(rad, ht, 6);
      const solid = new THREE.Mesh(geo, mtnSolidMat);
      solid.position.set(mx, -18 + ht / 2, mz);
      const wire = new THREE.Mesh(geo, mtnMat);
      wire.position.set(mx, -17.8 + ht / 2, mz);
      wire.scale.setScalar(1.01);
      parentGroup.add(solid, wire);
    });

    // 3. Glowing Starfield
    const starCount = 160;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 480;
      starPos[i * 3 + 1] = 20 + Math.random() * 140;
      starPos[i * 3 + 2] = -30 - Math.random() * 410;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 1.8, fog: false }));
    parentGroup.add(stars);

    // 4. Giant Neon Grid Floor far below
    const floorGrid = new THREE.GridHelper(520, 44, 0x22d3ee, 0x9333ea);
    floorGrid.position.set(0, -17.6, -170);
    parentGroup.add(floorGrid);
  } else if (themeId === 'voxel') {
    // 1. Crisp Blocky Voxel Clouds floating overhead
    const cloudMat = lambert({ color: 0xffffff });
    const cloudSpots = [
      [-55, 42, -50], [60, 48, -95], [-68, 45, -175],
      [62, 52, -230], [-45, 50, -315], [48, 46, -345]
    ];
    cloudSpots.forEach(([cx, cy, cz], idx) => {
      const cg = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 10), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 8), cloudMat);
      b2.position.set(2, 4, 0);
      cg.add(b1, b2);
      cg.position.set(cx, cy, cz);
      parentGroup.add(cg);
      animHandles.bobbers.push({ mesh: cg, baseY: cy, amp: 1.4, phase: idx * 1.1 });
    });

    // 2. Giant Colorful Spinning Blocky Voxel Gears along the course sides!
    const gearColors = [0x38bdf8, 0xfacc15, 0xf43f5e, 0x4ade80];
    [[-22, 10, -88, 1], [23, 12, -148, -1], [-20, 14, -210, 1], [22, 16, -275, -1]].forEach(([gx, gy, gz, dir], i) => {
      const gg = new THREE.Group();
      const mat = lambert({ color: gearColors[i % gearColors.length] });
      const ring = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 3), mat);
      gg.add(ring);
      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), mat);
        tooth.position.set(Math.cos(ang) * 7.2, Math.sin(ang) * 7.2, 0);
        gg.add(tooth);
      }
      const hole = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 3.4), lambert({ color: 0xf8fafc }));
      gg.add(hole);
      gg.position.set(gx, gy, gz);
      parentGroup.add(gg);
      animHandles.spinners.push({ mesh: gg, axis: 'z', speed: dir * 1.1 });
    });
  } else if (themeId === 'cardboard') {
    // 1. Layered Cardboard Cutout Clouds & Backdrop Mountains
    const kraftMat = lambert({ color: 0xc99c6d, flatShading: true });
    const creamMat = lambert({ color: 0xf5ead7, flatShading: true });
    [[-60, 44, -65], [64, 48, -125], [-55, 42, -215], [58, 52, -295]].forEach(([cx, cy, cz], i) => {
      const cg = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 1.8), creamMat);
      const top = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 1.8), creamMat);
      top.position.set(-2, 5, 0);
      cg.add(slab, top);
      cg.position.set(cx, cy, cz);
      parentGroup.add(cg);
      animHandles.bobbers.push({ mesh: cg, baseY: cy, amp: 1.0, phase: i });
    });

    // 2. Giant Spinning Pastel Origami Pinwheels!
    const pinColors = [0xf4a9b8, 0x93c5fd, 0xfde68a, 0xa7f3d0];
    [[-24, 15, -75, 1], [24, 17, -155, -1], [-22, 19, -245, 1]].forEach(([px, py, pz, dir]) => {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 26, 1.6), kraftMat);
      pole.position.set(px, py - 12, pz);
      parentGroup.add(pole);

      const wheel = new THREE.Group();
      wheel.position.set(px, py, pz + 1.2);
      for (let k = 0; k < 4; k++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(4.8, 11, 3), lambert({ color: pinColors[k], flatShading: true }));
        const ang = (k * Math.PI) / 2;
        blade.position.set(Math.cos(ang) * 5, Math.sin(ang) * 5, 0);
        blade.rotation.z = ang - Math.PI / 2;
        wheel.add(blade);
      }
      parentGroup.add(wheel);
      animHandles.spinners.push({ mesh: wheel, axis: 'z', speed: dir * 1.4 });
    });

    // 3. Origami Faceted Hot-Air Balloons
    [[34, 34, -90, 0xf4a9b8], [-38, 38, -195, 0x93c5fd], [36, 42, -310, 0xfde68a]].forEach(([bx, by, bz, col], i) => {
      const bg = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(7.5, 0), lambert({ color: col, flatShading: true }));
      const basket = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3, 3.5), kraftMat);
      basket.position.y = -11;
      bg.add(dome, basket);
      bg.position.set(bx, by, bz);
      parentGroup.add(bg);
      animHandles.bobbers.push({ mesh: bg, baseY: by, amp: 2.2, phase: i * 1.6 });
    });

    // 4. Crumpled Paper Balls floating on folded sea below (displaced low-poly dodecahedron!)
    const paperMat = lambert({ color: 0xf8fafc, flatShading: true });
    const crumpledGeo = createDisplacedGeometry(new THREE.DodecahedronGeometry(2.6, 0), 0.18, 2.2, 1.5);
    for (let i = 0; i < 14; i++) {
      const ball = new THREE.Mesh(crumpledGeo, paperMat);
      ball.position.set((Math.random() - 0.5) * 90, -16.5, -20 - i * 22);
      parentGroup.add(ball);
    }
  } else {
    // 'carnival' — Parti Stadyumu: Floating Cactus Islands, Stadium Stands, Hot Air Balloons & Rainbow Windmill!
    const grassMat = lambert({ color: 0x4ade80 });
    const dirtMat = lambert({ color: 0xb45309 });
    const cactusMat = lambert({ color: 0x22c55e });

    // Floating Cactus Islands flanking the track!
    [[-34, 6, -42], [35, 9, -78], [-36, 12, -160], [36, 14, -238], [-32, 18, -308]].forEach(([ix, iy, iz], i) => {
      const ig = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 12, 7), dirtMat);
      cone.rotation.x = Math.PI;
      cone.position.y = -6;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 8.6, 2.6, 7), grassMat);
      const cTrunk = new THREE.Mesh(new THREE.CapsuleGeometry(1.8, 5, 5, 8), cactusMat);
      cTrunk.position.y = 4.5;
      const cArm = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 2.5, 4, 6), cactusMat);
      cArm.position.set(2.2, 5.2, 0);
      cArm.rotation.z = -0.6;
      ig.add(cone, top, cTrunk, cArm);
      ig.position.set(ix, iy, iz);
      parentGroup.add(ig);
      animHandles.bobbers.push({ mesh: ig, baseY: iy, amp: 1.5, phase: i * 1.2 });
    });

    // Colorful Hot Air Balloons drifting high
    [[-46, 40, -120, 0xf472b6], [48, 44, -205, 0xfacc15], [-38, 46, -330, 0x38bdf8], [40, 48, -345, 0xa855f7]].forEach(([bx, by, bz, col], i) => {
      const bg = new THREE.Group();
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(8.5, 12, 10), lambert({ color: col }));
      const basket = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 3.8), dirtMat);
      basket.position.y = -11.5;
      bg.add(balloon, basket);
      bg.position.set(bx, by, bz);
      parentGroup.add(bg);
      animHandles.bobbers.push({ mesh: bg, baseY: by, amp: 2.8, phase: i * 1.5 });
    });

    // Giant Rainbow Carnival Windmill near Checkpoint 2
    const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.4, 24, 8), lambert({ color: 0xfef3c7 }));
    wmTower.position.set(-22, 12, -118);
    parentGroup.add(wmTower);
    const wmBlades = new THREE.Group();
    wmBlades.position.set(-22, 22, -115);
    const bladeCols = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80];
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13, 0.9), lambert({ color: bladeCols[k] }));
      const ang = (k * Math.PI) / 2;
      b.position.set(Math.cos(ang) * 6.5, Math.sin(ang) * 6.5, 0);
      b.rotation.z = ang - Math.PI / 2;
      wmBlades.add(b);
    }
    parentGroup.add(wmBlades);
    animHandles.spinners.push({ mesh: wmBlades, axis: 'z', speed: 1.25 });

    // Flanking Stadium Bleacher Stands near Start & Finish!
    const standMat = lambert({ color: 0xfbbf24 });
    const crowdColors = [0xf43f5e, 0x38bdf8, 0x4ade80, 0xc084fc];
    [[-30, -6, 0.35], [30, -6, -0.35], [-32, -310, -0.3], [32, -310, 0.3]].forEach(([sx, sz, rotY]) => {
      const sg = new THREE.Group();
      for (let tier = 0; tier < 3; tier++) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 28), standMat);
        bench.position.set((sx < 0 ? -1 : 1) * tier * 4.5, tier * 3.2, 0);
        sg.add(bench);
        const dotRow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 24), lambert({ color: crowdColors[tier % crowdColors.length] }));
        dotRow.position.set((sx < 0 ? -1 : 1) * tier * 4.5, tier * 3.2 + 2.1, 0);
        sg.add(dotRow);
      }
      sg.position.set(sx, 2, sz);
      sg.rotation.y = rotY;
      parentGroup.add(sg);
    });
  }

  return animHandles;
}

/**
 * Creates a theme-matched 3D runner character (Bean, Neon Bean, Voxel Blocky, or Faceted Origami!)
 */
export function createWipeoutRunnerRig(player, isSelf, themeRes) {
  const root = new THREE.Group();
  const bodyColor = new THREE.Color(player.color || '#38bdf8');
  const style = themeRes.runnerStyle;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 16),
    new THREE.MeshBasicMaterial({ color: 0x050b14, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const micro = getSharedMicroNoiseTexture();
  let bodyMat;
  if (style === 'neon') {
    bodyMat = new THREE.MeshStandardMaterial({ color: 0x11132e, emissive: bodyColor, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.4, bumpMap: micro, bumpScale: 0.15 });
  } else {
    bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, flatShading: style === 'origami', roughness: style === 'origami' ? 0.86 : 0.48, metalness: 0.1, bumpMap: micro, bumpScale: 0.18, roughnessMap: micro });
  }
  const faceMat = new THREE.MeshStandardMaterial({ color: style === 'neon' ? 0x09061a : 0xffe0bd, flatShading: style === 'origami', roughness: 0.65, metalness: 0.04 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: style === 'neon' ? 0x22d3ee : 0x0f172a });

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.36, 0.72, 0);
  rightLeg.position.set(0.36, 0.72, 0);

  if (style === 'voxel') {
    // Blocky Pixel Character (Reference Image 3!)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.85), bodyMat);
    torso.position.y = 1.25;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 1.0), faceMat);
    head.position.y = 2.3;
    head.castShadow = true;
    const hat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.38, 1.08), bodyMat);
    hat.position.y = 2.85;
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.45), bodyMat);
    lLegMesh.position.y = -0.35;
    leftLeg.add(lLegMesh);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.45), bodyMat);
    rLegMesh.position.y = -0.35;
    rightLeg.add(rLegMesh);
    bodyPivot.add(torso, head, hat, leftLeg, rightLeg);
  } else {
    // Fall Guys Bean / Origami Low-Poly / Neon Glowing Bean
    const segs = style === 'origami' ? 6 : 12;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 0.88, 4, segs), bodyMat);
    torso.position.y = 1.48;
    torso.castShadow = true;
    const facePlate = new THREE.Mesh(new THREE.SphereGeometry(0.48, segs, 8), faceMat);
    facePlate.position.set(0, 1.85, 0.36);
    facePlate.scale.set(0.95, 0.78, 0.65);

    const legGeo = new THREE.CapsuleGeometry(0.22, 0.36, 4, 6);
    const lLegMesh = new THREE.Mesh(legGeo, bodyMat);
    lLegMesh.position.y = -0.32;
    leftLeg.add(lLegMesh);
    const rLegMesh = new THREE.Mesh(legGeo, bodyMat);
    rLegMesh.position.y = -0.32;
    rightLeg.add(rLegMesh);
    bodyPivot.add(torso, facePlate, leftLeg, rightLeg);
  }

  // Cute Eyes on front (+Z local before facing rotation)
  [-0.18, 0.18].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), eyeMat);
    eye.position.set(ex, style === 'voxel' ? 2.32 : 1.92, style === 'voxel' ? 0.52 : 0.68);
    bodyPivot.add(eye);
  });

  // Frozen Ice Cube Overlay (visible when hit by Frost Slow skill!)
  const iceCube = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.7, 2.1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, depthWrite: false })
  );
  iceCube.position.y = 1.4;
  iceCube.visible = false;
  root.add(iceCube);

  // Turbo Aura Ring (visible when Turbo Rocket skill is active!)
  const turboRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.6, 18),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  turboRing.rotation.x = -Math.PI / 2;
  turboRing.position.y = 0.15;
  turboRing.visible = false;
  root.add(turboRing);

  // Floating Name Tag Sprite
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 256;
  nameCanvas.height = 64;
  const ctx = nameCanvas.getContext('2d');
  ctx.fillStyle = isSelf ? 'rgba(14, 165, 233, 0.92)' : 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 18);
  ctx.fill();
  ctx.strokeStyle = isSelf ? '#ffffff' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '900 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${player.avatar || ''} ${player.name || ''}`.slice(0, 16), 128, 33);
  const nameTex = new THREE.CanvasTexture(nameCanvas);
  nameTex.colorSpace = THREE.SRGBColorSpace;
  const nameMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false });
  const nameSprite = new THREE.Sprite(nameMat);
  nameSprite.scale.set(4.8, 1.2, 1);
  nameSprite.position.set(0, 3.8, 0);
  nameSprite.renderOrder = 10;
  root.add(nameSprite);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    shadow,
    iceCube,
    turboRing,
    nameTex,
    nameMat,
    walkPhase: 0,
    x: player.x,
    y: player.y,
    z: player.z,
    facing: player.facing || Math.PI
  };
}
