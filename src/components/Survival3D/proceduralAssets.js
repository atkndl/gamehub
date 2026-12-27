import * as THREE from 'three';

/**
 * Stylized, Charming & Vibrant 100% Procedural 3D Assets for Survival 3D
 * Inspired by playful stylized 3D adventure / diorama art: warm sunlight, soft shadows,
 * cozy chunky architecture, lush rounded foliage, expressive animated chibi characters,
 * and shared GPU material/texture pools for locked 60 FPS online performance.
 */

// Shared subtle micro-grain bump & roughness texture so NO surface is ever bare flat color!
let _sharedMicroNoiseTex = null;
export function getSharedMicroNoiseTexture() {
  if (_sharedMicroNoiseTex) return _sharedMicroNoiseTex;
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 620; i++) {
    const v = 96 + ((i * 53) % 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 37) % size, (i * 71) % size, 2 + (i % 3), 2 + ((i + 1) % 3));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _sharedMicroNoiseTex = tex;
  return tex;
}

// Stylized PBR Material helper (MeshStandardMaterial + procedural micro-roughness/bump so no bare plastic!)
export function pbrMat(opts = {}) {
  const micro = getSharedMicroNoiseTexture();
  return new THREE.MeshStandardMaterial({
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.08,
    bumpMap: opts.bumpMap !== undefined ? opts.bumpMap : micro,
    bumpScale: opts.bumpScale ?? 0.35,
    roughnessMap: opts.roughnessMap !== undefined ? opts.roughnessMap : micro,
    ...opts
  });
}

// Keep internal alias so all character/weapon/prop builders automatically upgrade to rich PBR!
function lambert(opts) {
  return pbrMat(opts);
}

/**
 * Deterministic spatial vertex displacement for stylized low-poly organic geometry
 * (Welded across shared coordinates so zero cracks/seams appear!)
 */
export function createDisplacedGeometry(geometry, amplitude = 0.09, freq = 3.2, seed = 1.7) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed) * Math.cos(y * (freq * 1.13) - seed * 0.7) * Math.sin(z * (freq * 0.91) + seed * 1.3) +
      0.5 * Math.cos((x + y - z) * freq * 1.7 + seed * 2.1);
    const factor = 1 + n * amplitude;
    pos.setXYZ(i, x * factor, y * factor, z * factor);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a single merged 3-blade splayed 3D grass tuft BufferGeometry (1 draw call for 1,800+ lush grass clusters!)
 */
export function createGrassTuftGeometry() {
  const blades = [
    { rotY: 0, tiltZ: 0.24, h: 17, w: 3.8, ox: 0, oz: 0 },
    { rotY: 2.09, tiltZ: 0.30, h: 14.5, w: 3.4, ox: 2.2, oz: 1.4 },
    { rotY: 4.18, tiltZ: 0.28, h: 12.5, w: 3.2, ox: -2.0, oz: 1.6 }
  ];
  const positions = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  blades.forEach(b => {
    e.set(0, b.rotY, b.tiltZ, 'YXZ');
    q.setFromEuler(e);
    m.makeRotationFromQuaternion(q);
    // Double-sided tapered diamond/triangle grass blade (2 triangles per blade)
    const localPts = [
      [-b.w, 0, 0], [b.w, 0, 0], [0, b.h, 0],
      [b.w, 0, 0], [-b.w, 0, 0], [0, b.h, 0]
    ];
    localPts.forEach(([lx, ly, lz]) => {
      v.set(lx, ly, lz).applyMatrix4(m);
      positions.push(v.x + b.ox, v.y, v.z + b.oz);
    });
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * True 3D Extruded/Beveled Wooden Supply Crate (unit 1x1x1 centered at origin):
 * Recessed inner plank core + 12 proud outer timber frame rails + 3D diagonal X-braces + 8 steel corner brackets!
 */
export function createDetailedCrateMesh(plankMat, frameMat, bracketMat, unitBoxGeo) {
  const grp = new THREE.Group();
  const plankMeshes = [];

  // Slightly recessed inner wood core so outer timber frame & diagonal braces cast real 3D bevel depth!
  const core = new THREE.Mesh(unitBoxGeo, plankMat);
  core.scale.set(0.89, 0.89, 0.89);
  core.castShadow = true;
  core.receiveShadow = true;
  grp.add(core);
  plankMeshes.push(core);

  const f = 0.095; // frame beam thickness
  const half = 0.5 - f / 2;

  // 4 Vertical Corner Frame Posts
  [[-half, -half], [half, -half], [-half, half], [half, half]].forEach(([x, z]) => {
    const post = new THREE.Mesh(unitBoxGeo, frameMat);
    post.scale.set(f, 1.0, f);
    post.position.set(x, 0, z);
    post.castShadow = true;
    grp.add(post);
  });

  // 8 Horizontal Frame Beams (Top & Bottom edges)
  [-half, half].forEach(y => {
    [-half, half].forEach(z => {
      const bx = new THREE.Mesh(unitBoxGeo, frameMat);
      bx.scale.set(1.0, f, f);
      bx.position.set(0, y, z);
      grp.add(bx);
    });
    [-half, half].forEach(x => {
      const bz = new THREE.Mesh(unitBoxGeo, frameMat);
      bz.scale.set(f, f, 1.0);
      bz.position.set(x, y, 0);
      grp.add(bz);
    });
  });

  // Extruded 3D Diagonal Cross-Braces on Front, Back, Left, Right & Top Lid!
  const braceLen = 1.12;
  const braceW = 0.085;
  const braceD = 0.055;
  // Front & Back Z faces
  [-0.465, 0.465].forEach(z => {
    const d1 = new THREE.Mesh(unitBoxGeo, frameMat);
    d1.scale.set(braceLen, braceW, braceD);
    d1.position.set(0, 0, z);
    d1.rotation.z = Math.PI / 4;
    grp.add(d1);
  });
  // Left & Right X faces
  [-0.465, 0.465].forEach(x => {
    const d1 = new THREE.Mesh(unitBoxGeo, frameMat);
    d1.scale.set(braceD, braceW, braceLen);
    d1.position.set(x, 0, 0);
    d1.rotation.x = Math.PI / 4;
    grp.add(d1);
  });
  // Top Lid X-brace (clearly visible from diorama camera!)
  [Math.PI / 4, -Math.PI / 4].forEach(rotY => {
    const topDiag = new THREE.Mesh(unitBoxGeo, frameMat);
    topDiag.scale.set(braceLen, braceD, braceW);
    topDiag.position.set(0, 0.468, 0);
    topDiag.rotation.y = rotY;
    grp.add(topDiag);
  });

  // 4 Top Metal Corner Reinforcement Brackets catching RoomEnvironment highlights!
  [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]].forEach(([cx, cz]) => {
    const br = new THREE.Mesh(unitBoxGeo, bracketMat);
    br.scale.set(0.13, 0.13, 0.13);
    br.position.set(cx, 0.455, cz);
    grp.add(br);
  });

  return { group: grp, plankMeshes };
}

/**
 * True 3D Industrial Steel Drum Barrel:
 * Worn red steel drum + 4 extruded metallic torus hoops (top, bottom, 2 rolling ribs) + recessed lid & steel bung cap!
 */
export function createDetailedBarrelMesh(barrelGeo, barrelRingGeo, barrelMat, capMat, steelRingMat) {
  const grp = new THREE.Group();

  const cyl = new THREE.Mesh(barrelGeo, barrelMat);
  cyl.position.y = 22;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  grp.add(cyl);

  // 4 Extruded 3D Metallic Reinforcement Hoops (Bottom rim, 2 rolling ribs, Top rim!)
  [3.0, 15.5, 29.0, 42.5].forEach((hy, idx) => {
    const hoop = new THREE.Mesh(barrelRingGeo, steelRingMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    const sc = (idx === 0 || idx === 3) ? 1.02 : 1.035;
    hoop.scale.set(sc, sc, 1.0);
    grp.add(hoop);
  });

  // Recessed top lid plate + raised steel bung cap plug
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(18.0, 18.0, 2.2, 14), capMat);
  lid.position.y = 42.2;
  const bung = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.2, 8), steelRingMat);
  bung.position.set(7.5, 44.2, 4.0);
  grp.add(lid, bung);

  return grp;
}

/**
 * Soft feathered radial cloud wisp & ground shadow textures (replaces opaque white sphere clouds!)
 */
export function createSoftCloudTextures() {
  // 1. Dreamy translucent multi-lobe cloud wisp texture
  const wisp = makeCanvas(256, 256);
  const wctx = wisp.ctx;
  wctx.clearRect(0, 0, 256, 256);
  const puffs = [
    [128, 128, 108, 0.52],
    [82, 136, 74, 0.42],
    [176, 132, 76, 0.42],
    [118, 92, 68, 0.38],
    [152, 158, 66, 0.36]
  ];
  puffs.forEach(([px, py, pr, alpha]) => {
    const g = wctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(241, 248, 255, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    wctx.fillStyle = g;
    wctx.beginPath();
    wctx.arc(px, py, pr, 0, Math.PI * 2);
    wctx.fill();
  });
  const wispTex = new THREE.CanvasTexture(wisp.canvas);
  wispTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Soft dark ground cloud shadow texture
  const shad = makeCanvas(256, 256);
  const sctx = shad.ctx;
  sctx.clearRect(0, 0, 256, 256);
  const sg = sctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  sg.addColorStop(0, 'rgba(15, 28, 46, 0.38)');
  sg.addColorStop(0.58, 'rgba(15, 28, 46, 0.18)');
  sg.addColorStop(1, 'rgba(15, 28, 46, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shad.canvas);

  return { wispTex, shadowTex };
}

/**
 * Procedural PBR Bump & Roughness Map Generators for Grass, Concrete, Crate, Container & Asphalt
 */
export function createSurfaceDetailMaps(kind = 'grass', repeat = 1) {
  const size = 256;
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const bctx = bump.ctx;
  const rctx = rough.ctx;

  if (kind === 'container') {
    // Deep corrugated steel vertical ribs + metallic/weathered roughness bands!
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#8a8a8a';
    rctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 20) {
      bctx.fillStyle = '#e8e8e8';
      bctx.fillRect(x + 2, 12, 8, size - 24);
      bctx.fillStyle = '#242424';
      bctx.fillRect(x + 12, 12, 6, size - 24);
      // Raised ribs catch subtle specular light (lower roughness), troughs stay rougher
      rctx.fillStyle = '#5a5a5a';
      rctx.fillRect(x + 2, 12, 8, size - 24);
      rctx.fillStyle = '#b4b4b4';
      rctx.fillRect(x + 12, 12, 6, size - 24);
    }
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, size - 10, size - 10);
  } else if (kind === 'crate') {
    // Timber planks, X-brace relief, outer trim & shiny low-roughness brass rivets!
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#cfcfcf';
    rctx.fillRect(0, 0, size, size);
    bctx.strokeStyle = '#202020';
    bctx.lineWidth = 4;
    for (let y = 32; y < size; y += 32) {
      bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(size, y); bctx.stroke();
    }
    bctx.strokeStyle = '#e5e5e5';
    bctx.lineWidth = 22;
    bctx.beginPath();
    bctx.moveTo(18, 18); bctx.lineTo(size - 18, size - 18);
    bctx.moveTo(size - 18, 18); bctx.lineTo(18, size - 18);
    bctx.stroke();
    bctx.strokeRect(12, 12, size - 24, size - 24);
    // Shiny brass corner rivets (dark in roughnessMap = glossy!)
    [[22, 22], [size - 22, 22], [22, size - 22], [size - 22, size - 22]].forEach(([rx, ry]) => {
      bctx.fillStyle = '#ffffff';
      bctx.beginPath(); bctx.arc(rx, ry, 7, 0, Math.PI * 2); bctx.fill();
      rctx.fillStyle = '#383838';
      rctx.beginPath(); rctx.arc(rx, ry, 7, 0, Math.PI * 2); rctx.fill();
    });
  } else if (kind === 'concrete') {
    // Architectural masonry block seams + tactile stone grain
    bctx.fillStyle = '#a8a8a8';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#d8d8d8';
    rctx.fillRect(0, 0, size, size);
    const brickH = 42;
    const brickW = 84;
    for (let row = 0; row < 7; row++) {
      const y = row * brickH;
      const offset = (row % 2) * (brickW / 2);
      for (let col = -1; col < 5; col++) {
        const x = col * brickW + offset;
        bctx.strokeStyle = '#2d2d2d';
        bctx.lineWidth = 4;
        bctx.strokeRect(x + 2, y + 2, brickW - 4, brickH - 4);
      }
    }
    for (let i = 0; i < 420; i++) {
      const v = 90 + (i * 31) % 80;
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect((i * 47) % size, (i * 89) % size, 3, 3);
      rctx.fillStyle = `rgb(${180 + (i % 65)},${180 + (i % 65)},${180 + (i % 65)})`;
      rctx.fillRect((i * 59) % size, (i * 73) % size, 4, 4);
    }
  } else if (kind === 'barrel') {
    // Pressed steel barrel ribs + chipped paint metallic wear patches (bare steel = glossy!)
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#b8b8b8';
    rctx.fillRect(0, 0, size, size);
    // Horizontal rolling hoops
    [44, 204].forEach(ry => {
      bctx.fillStyle = '#f2f2f2';
      bctx.fillRect(0, ry - 4, size, 10);
      rctx.fillStyle = '#686868';
      rctx.fillRect(0, ry - 4, size, 10);
    });
    // Scratched metallic wear spots (bright specular steel in roughnessMap!)
    for (let i = 0; i < 85; i++) {
      const sx = (i * 47) % size;
      const sy = (i * 73) % size;
      const sw = 4 + (i % 12);
      const sh = 2 + (i % 4);
      bctx.fillStyle = '#383838';
      bctx.fillRect(sx, sy, sw, sh);
      rctx.fillStyle = '#303030';
      rctx.fillRect(sx, sy, sw, sh);
    }
  } else if (kind === 'asphalt') {
    // Coarse gravel tarmac aggregate bump + jagged road cracks & worn wheel-track roughness
    bctx.fillStyle = '#868686';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#c4c4c4';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 950; i++) {
      const v = 50 + (i * 43) % 145;
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect((i * 37) % size, (i * 83) % size, 2, 2);
      const rv = 150 + (i * 29) % 90;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect((i * 61) % size, (i * 97) % size, 3, 3);
    }
    // Deep recessed asphalt fissure cracks
    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2.5;
    rctx.strokeStyle = '#ececec';
    rctx.lineWidth = 3;
    [[24, 18, 68, 72, 114, 96, 152, 158], [186, 32, 162, 92, 204, 146, 226, 212], [44, 174, 92, 198, 134, 238, 168, 248]].forEach(pts => {
      [bctx, rctx].forEach(c => {
        c.beginPath();
        c.moveTo(pts[0], pts[1]);
        for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]);
        c.stroke();
      });
    });
  } else {
    // Organic Grass / Terrain micro-tufts & subtle soil roughness variation
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 520; i++) {
      const v = 70 + (i * 41) % 115;
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect((i * 53) % size, (i * 79) % size, 3, 5);
      const rv = 190 + (i * 19) % 58;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect((i * 67) % size, (i * 43) % size, 6, 6);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  const roughnessMap = new THREE.CanvasTexture(rough.canvas);
  [bumpMap, roughnessMap].forEach(t => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  });
  return { bumpMap, roughnessMap };
}

// Universal canvas helper
function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

// Universal rounded-rect helper (works across all browsers without ctx.roundRect)
function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ==================== PAINTERLY PROCEDURAL PBR TEXTURES ====================

export function createGrassTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);

  // Vibrant sunlit emerald-meadow base (fast 256px procedural texture for instant Safari startup!)
  ctx.fillStyle = '#4c9a45';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 18;
    const roll = Math.random();
    ctx.fillStyle = roll < 0.45
      ? 'rgba(110, 189, 78, 0.30)'
      : roll < 0.85
      ? 'rgba(56, 128, 54, 0.25)'
      : 'rgba(163, 217, 99, 0.20)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(167, 232, 114, 0.32)' : 'rgba(38, 92, 42, 0.22)';
    ctx.fillRect(x, y, 2, 4);
  }

  const flowerColors = ['#fef08a', '#ffffff', '#fbcfe8', '#fde047'];
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConcreteTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm cozy sandstone-cream fortress brick base
  ctx.fillStyle = '#d6c7b2';
  ctx.fillRect(0, 0, size, size);

  // Hand-painted brick blocks with warm variations
  const brickH = 42;
  const brickW = 84;
  for (let row = 0; row < 7; row++) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < 5; col++) {
      const x = col * brickW + offset;
      const tone = (row * 7 + col * 13) % 3;
      ctx.fillStyle = tone === 0 ? '#dfd2be' : tone === 1 ? '#cbbba4' : '#d5c5ae';
      drawRoundedRectPath(ctx, x + 3, y + 3, brickW - 6, brickH - 6, 7);
      ctx.fill();

      // Top warm highlight
      ctx.fillStyle = 'rgba(255, 250, 240, 0.25)';
      ctx.fillRect(x + 8, y + 5, brickW - 16, 4);

      // Soft mortar outline
      ctx.strokeStyle = 'rgba(92, 74, 58, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // Soft mossy trim at very bottom of wall
  const mossGrad = ctx.createLinearGradient(0, size - 36, 0, size);
  mossGrad.addColorStop(0, 'rgba(74, 154, 68, 0)');
  mossGrad.addColorStop(1, 'rgba(74, 154, 68, 0.32)');
  ctx.fillStyle = mossGrad;
  ctx.fillRect(0, size - 36, size, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrateTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm golden-oak cartoon supply chest timber
  ctx.fillStyle = '#c97b32';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#7c4314';
  ctx.lineWidth = 4;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Warm highlight wood grain
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255, 232, 180, 0.14)' : 'rgba(78, 36, 10, 0.12)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 26 + Math.random() * 44, 2.5);
  }

  // Chunky X-bracing
  ctx.strokeStyle = '#9a5219';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(size - 18, size - 18);
  ctx.moveTo(size - 18, 18);
  ctx.lineTo(18, size - 18);
  ctx.stroke();

  // Outer frame trim
  ctx.strokeStyle = '#6c360c';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  // Cute shiny brass corner rivets
  ctx.fillStyle = '#fbbf24';
  const corners = [[22, 22], [size - 22, 22], [22, size - 22], [size - 22, size - 22]];
  corners.forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContainerTexture(hexColor = '#ef4444') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  // Playful stylized corrugated panels with bright specular bands
  for (let x = 0; x < size; x += 20) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(x, 14, 7, size - 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x + 7, 14, 5, size - 28);
  }

  // White accent stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(0, 0, size, 16);
  ctx.fillRect(0, size - 16, size, 16);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarrelTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Rich industrial crimson enamel paint base with subtle vertical weathering
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, '#c82323');
  baseGrad.addColorStop(0.5, '#dc2626');
  baseGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Hazard yellow-black warning belt
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 92, size, 72);
  ctx.fillStyle = '#1e293b';
  for (let x = -64; x < size + 64; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 92);
    ctx.lineTo(x + 18, 92);
    ctx.lineTo(x - 10, 164);
    ctx.lineTo(x - 28, 164);
    ctx.closePath();
    ctx.fill();
  }

  // Pressed metal rolling hoops with metallic rim wear
  [42, 202].forEach(ry => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(0, ry, size, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(0, ry + 6, size, 4);
  });

  // Metallic edge chipping, brushed steel scratches & subtle rust scuffs!
  for (let i = 0; i < 95; i++) {
    const sx = (i * 47) % size;
    const sy = (i * 73) % size;
    const sw = 4 + (i % 13);
    const sh = 2 + (i % 4);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(203, 213, 225, 0.58)' : 'rgba(69, 26, 3, 0.36)';
    ctx.fillRect(sx, sy, sw, sh);
  }
  // Scuffed bare-steel rim along top & bottom edges
  ctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 6, size, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloorTileTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm cozy wooden plank floor inside houses!
  ctx.fillStyle = '#b07d4f';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#bc8a5b' : '#a67448';
    ctx.fillRect(0, y + 2, size, 28);
    ctx.strokeStyle = 'rgba(69, 39, 18, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, y, size, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== SHARED MATERIAL & GEOMETRY LIBRARY ====================

export function createRoadTexture(style = 'cobble') {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (style === 'cobble') {
    // Weathered cracked tarmac/cobble tactical road
    ctx.fillStyle = '#626871';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 720; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 41, 59, 0.24)' : 'rgba(203, 213, 225, 0.16)';
      ctx.fillRect((i * 43) % 256, (i * 89) % 256, 3, 3);
    }
    // Subtle dark asphalt cracks
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 2.2;
    [[26, 20, 74, 76, 108, 128, 144, 174], [198, 28, 166, 98, 212, 168, 188, 238]].forEach(pts => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
      ctx.stroke();
    });
    // Faded center road stripe
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.62)';
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 18]);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Multi-tone weathered dirt track with wheel ruts & small pebbles
    ctx.fillStyle = '#b88b5a';
    ctx.fillRect(0, 0, 256, 256);
    // Darker packed tire tracks
    ctx.fillStyle = 'rgba(120, 76, 38, 0.28)';
    ctx.fillRect(46, 0, 34, 256);
    ctx.fillRect(176, 0, 34, 256);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 82, 42, 0.30)' : i % 3 === 1 ? 'rgba(226, 190, 136, 0.28)' : 'rgba(92, 62, 34, 0.22)';
      ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4 + (i % 4), 2 + (i % 3));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#3f4b5b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.34)' : 'rgba(148,163,184,0.20)';
    ctx.fillRect((i * 41) % 256, (i * 83) % 256, 3, 3);
  }
  // Cracked asphalt seams
  ctx.strokeStyle = 'rgba(10, 15, 28, 0.62)';
  ctx.lineWidth = 2.4;
  [[24, 18, 68, 72, 114, 96, 152, 158], [186, 32, 162, 92, 204, 146, 226, 212], [44, 174, 92, 198, 134, 238, 168, 248]].forEach(pts => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
    ctx.stroke();
  });
  // Worn yellow port safety stripes on edges
  ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 248, 256, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSharedAssetLibrary() {
  const mats = {
    darkMetal: lambert({ color: 0x1e293b }),
    gunmetal: lambert({ color: 0x475569 }),
    silverMetal: lambert({ color: 0xcbd5e1 }),
    wood: lambert({ color: 0xb45309 }),
    oliveTactical: lambert({ color: 0x4d7c0f }),
    accent: lambert({ color: 0x0f172a }),
    holoBlue: lambert({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65 }),
    scopePurple: lambert({ color: 0x9333ea, emissive: 0x6b21a8, emissiveIntensity: 0.45 }),
    goldMetal: lambert({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3 }),
    fragGreen: lambert({ color: 0x22c55e }),
    fragOrange: lambert({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.4 }),
    smokeGray: lambert({ color: 0xe2e8f0, emissive: 0x64748b, emissiveIntensity: 0.25 }),
    impulseCyan: lambert({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.65 }),
    goldPin: lambert({ color: 0xfacc15 }),
    ammoGreen: lambert({ color: 0x16a34a }),
    sodaCyan: lambert({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.4 }),
    medWhite: lambert({ color: 0xffffff }),
    medRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    lootDisc: new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.62 }),
    // Selective Bloom HDR Loot Glow Rings (luminance > 1.0 so ONLY loot glows, zone & tracers bloom!)
    ringWeapon: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfde047).multiplyScalar(1.45), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    ringLegendary: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf59e0b).multiplyScalar(1.75), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.96 }),
    ringScope: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc084fc).multiplyScalar(1.5), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    ringArmor: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38bdf8).multiplyScalar(1.5), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    ringGrenade: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfb923c).multiplyScalar(1.5), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    ringSmoke: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe2e8f0).multiplyScalar(1.3), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    ringImpulse: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x22d3ee).multiplyScalar(1.6), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }),
    ringHeal: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x34d399).multiplyScalar(1.45), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    armorLvl1: lambert({ color: 0x94a3b8 }),
    armorLvl2: lambert({ color: 0x38bdf8 }),
    armorLvl3: lambert({ color: 0xfbbf24 })
  };

  const geos = {
    lootRing: new THREE.RingGeometry(17, 24, 24),
    lootDisc: new THREE.CircleGeometry(17, 20),
    scopeTube: new THREE.CylinderGeometry(4.8, 5.8, 20, 12),
    vestBox: new THREE.BoxGeometry(18, 18, 12),
    helmetDome: new THREE.SphereGeometry(11, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    fragLoot: new THREE.DodecahedronGeometry(8.8, 1),
    smokeLoot: new THREE.CylinderGeometry(5.5, 5.5, 16, 12),
    impulseLoot: new THREE.OctahedronGeometry(9.5, 1),
    ammoBox: new THREE.BoxGeometry(18, 12, 14),
    sodaCan: new THREE.CylinderGeometry(6.0, 6.0, 17, 12),
    medBox: new THREE.BoxGeometry(18, 13, 16),
    medCrossH: new THREE.BoxGeometry(10, 3.0, 16.5),
    medCrossV: new THREE.BoxGeometry(3.0, 10, 16.5)
  };

  // Cache crisp compact 256x54 label CanvasTextures (each loot sprite gets its own opacity-fadeable material!)
  const labelTexCache = new Map();
  const getLootLabelTexture = (labelText, accentCss) => {
    const key = `${labelText}|${accentCss}`;
    if (labelTexCache.has(key)) return labelTexCache.get(key);

    const { canvas, ctx } = makeCanvas(256, 54);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    drawRoundedRectPath(ctx, 6, 6, 244, 42, 14);
    ctx.fill();
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.font = '800 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(labelText.slice(0, 18), 128, 28);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    labelTexCache.set(key, tex);
    return tex;
  };

  const buildWeaponMesh = (weaponId, castShadow = true) => {
    const g = new THREE.Group();
    const { darkMetal, gunmetal, silverMetal, wood, oliveTactical, accent, holoBlue, scopePurple, goldMetal, fragGreen, smokeGray, impulseCyan, fragOrange, goldPin } = mats;

    if (weaponId === 'm9') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(17, 4.6, 3.8), silverMetal);
      slide.position.set(14, 1.0, 0);
      g.add(slide);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(15, 2.4, 3.5), darkMetal);
      lower.position.set(13, -1.6, 0);
      g.add(lower);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 8.2, 3.4), accent);
      grip.position.set(7.5, -4.5, 0);
      grip.rotation.z = 0.28;
      g.add(grip);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 4, 8), darkMetal);
      muzzle.rotation.z = Math.PI / 2;
      muzzle.position.set(23.5, 1.0, 0);
      g.add(muzzle);
    } else if (weaponId === 'm870') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(13, 6.2, 4.6), wood);
      stock.position.set(5, -1.2, 0);
      stock.rotation.z = 0.1;
      g.add(stock);
      const body = new THREE.Mesh(new THREE.BoxGeometry(15, 5.8, 5.0), darkMetal);
      body.position.set(17, 0.2, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 23, 10), gunmetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(32, 1.5, 0);
      g.add(barrel);
      const underTube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 18, 8), silverMetal);
      underTube.rotation.z = Math.PI / 2;
      underTube.position.set(29, -1.4, 0);
      g.add(underTube);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(11, 4.8, 5.2), wood);
      pump.position.set(28, -1.7, 0);
      g.add(pump);
    } else if (weaponId === 'ak47') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(13, 6.0, 4.2), wood);
      stock.position.set(5, -1.0, 0);
      stock.rotation.z = 0.12;
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(16, 5.8, 4.8), darkMetal);
      receiver.position.set(18, 0.2, 0);
      g.add(receiver);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(12, 4.8, 4.5), wood);
      handguard.position.set(30, -0.1, 0);
      g.add(handguard);
      const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 12, 8), gunmetal);
      gasTube.rotation.z = Math.PI / 2;
      gasTube.position.set(30, 2.4, 0);
      g.add(gasTube);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 16, 8), darkMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(40, 0.5, 0);
      g.add(barrel);
      const frontSight = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.5, 2.0), darkMetal);
      frontSight.position.set(44, 2.6, 0);
      g.add(frontSight);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(5.2, 12.5, 3.8), fragOrange);
      mag.position.set(23, -7.2, 0);
      mag.rotation.z = -0.34;
      g.add(mag);
    } else if (weaponId === 'm4a1') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(11, 6.4, 4.4), accent);
      stock.position.set(5, 0.2, 0);
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(17, 6.0, 5.0), darkMetal);
      receiver.position.set(18, 0.2, 0);
      g.add(receiver);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(15, 4.8, 4.6), gunmetal);
      rail.position.set(32, 0.4, 0);
      g.add(rail);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.2, 3.0), accent);
      grip.position.set(31, -4.5, 0);
      g.add(grip);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 13, 10), accent);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(43, 0.5, 0);
      g.add(barrel);
      const holo = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.2, 3.8), holoBlue);
      holo.position.set(19, 4.6, 0);
      g.add(holo);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(4.5, 10, 3.4), gunmetal);
      mag.position.set(22, -6.2, 0);
      mag.rotation.z = -0.16;
      g.add(mag);
    } else if (weaponId === 'mosin') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(31, 5.2, 4.4), wood);
      body.position.set(18, -0.4, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 26, 10), darkMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(41, 0.9, 0);
      g.add(barrel);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 15, 10), scopePurple);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(22, 4.8, 0);
      g.add(scope);
    } else if (weaponId === 'mp5') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 3.6), accent);
      stock.position.set(5, 0.5, 0);
      g.add(stock);
      const body = new THREE.Mesh(new THREE.BoxGeometry(19, 5.8, 4.8), darkMetal);
      body.position.set(17, 0.2, 0);
      g.add(body);
      const supp = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 11, 10), gunmetal);
      supp.rotation.z = Math.PI / 2;
      supp.position.set(31, 0.4, 0);
      g.add(supp);
      const redDot = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 2.8), holoBlue);
      redDot.position.set(17, 4.2, 0);
      g.add(redDot);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(3.8, 11.5, 3.4), accent);
      mag.position.set(22, -6.8, 0);
      mag.rotation.z = -0.25;
      g.add(mag);
    } else if (weaponId === 'awm') {
      // Legendary Olive & Gold Airdrop Sniper Rifle!
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(30, 6.2, 4.8), oliveTactical);
      chassis.position.set(18, -0.2, 0);
      g.add(chassis);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 28, 10), darkMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(44, 1.0, 0);
      g.add(barrel);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.2, 4.4), goldMetal);
      brake.position.set(57, 1.0, 0);
      g.add(brake);
      const megaScope = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.5, 19, 12), goldMetal);
      megaScope.rotation.z = Math.PI / 2;
      megaScope.position.set(23, 5.8, 0);
      g.add(megaScope);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2, 10), holoBlue);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(32.5, 5.8, 0);
      g.add(lens);
    } else if (weaponId === 'rpg') {
      // Legendary Cartoon Mini Rocket Launcher!
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 38, 12), oliveTactical);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(20, 2.5, 0);
      g.add(tube);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 3.8, 7, 10), darkMetal);
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.set(0, 2.5, 0);
      g.add(exhaust);
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(5.4, 13, 12), fragOrange);
      warhead.rotation.z = -Math.PI / 2;
      warhead.position.set(44, 2.5, 0);
      g.add(warhead);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 4, 10), goldMetal);
      band.rotation.z = Math.PI / 2;
      band.position.set(34, 2.5, 0);
      g.add(band);
    } else if (weaponId === 'grenade') {
      const frag = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 1), fragGreen);
      frag.position.set(17, 1, 5);
      g.add(frag);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 6), goldPin);
      pin.position.set(17, 7.0, 5);
      g.add(pin);
    } else if (weaponId === 'smoke') {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 12, 10), smokeGray);
      can.position.set(17, 1, 5);
      g.add(can);
    } else if (weaponId === 'impulse') {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(6.8, 1), impulseCyan);
      orb.position.set(17, 1, 5);
      g.add(orb);
    }

    if (castShadow) {
      g.traverse(child => {
        if (child.isMesh) child.castShadow = true;
      });
    }
    return g;
  };

  const weaponPrototypes = {};
  ['m9', 'm870', 'ak47', 'm4a1', 'mosin', 'mp5', 'awm', 'rpg'].forEach(wId => {
    weaponPrototypes[wId] = buildWeaponMesh(wId, false);
  });

  const createLootMesh = (item) => {
    const group = new THREE.Group();
    const isLegendary = item.itemKey === 'awm' || item.itemKey === 'rpg' || item.level === 3 || item.itemKey === '8x';

    const ringMat = isLegendary
      ? mats.ringLegendary
      : item.type === 'weapon'
      ? mats.ringWeapon
      : item.type === 'scope'
      ? mats.ringScope
      : (item.type === 'helmet' || item.type === 'vest')
      ? mats.ringArmor
      : item.type === 'smoke'
      ? mats.ringSmoke
      : item.type === 'impulse'
      ? mats.ringImpulse
      : item.type === 'grenade'
      ? mats.ringGrenade
      : mats.ringHeal;

    const accentCss = isLegendary
      ? '#f59e0b'
      : item.type === 'weapon'
      ? '#fde047'
      : item.type === 'scope'
      ? '#c084fc'
      : (item.type === 'helmet' || item.type === 'vest')
      ? '#38bdf8'
      : item.type === 'smoke'
      ? '#e2e8f0'
      : item.type === 'impulse'
      ? '#22d3ee'
      : item.type === 'grenade'
      ? '#fb923c'
      : '#34d399';

    const ring = new THREE.Mesh(geos.lootRing, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.9;
    group.add(ring);

    const disc = new THREE.Mesh(geos.lootDisc, mats.lootDisc);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.6;
    group.add(disc);

    const propPivot = new THREE.Group();
    propPivot.position.y = 17;
    group.add(propPivot);

    if (item.type === 'weapon') {
      const proto = weaponPrototypes[item.itemKey] || weaponPrototypes.ak47;
      const wm = proto.clone();
      wm.scale.set(0.92, 0.92, 0.92);
      wm.position.set(-18, 0, 0);
      propPivot.add(wm);
    } else if (item.type === 'scope') {
      const tube = new THREE.Mesh(geos.scopeTube, mats.scopePurple);
      tube.rotation.z = Math.PI / 2;
      propPivot.add(tube);
    } else if (item.type === 'vest') {
      const aMat = item.level === 3 ? mats.armorLvl3 : item.level === 2 ? mats.armorLvl2 : mats.armorLvl1;
      propPivot.add(new THREE.Mesh(geos.vestBox, aMat));
    } else if (item.type === 'helmet') {
      const aMat = item.level === 3 ? mats.armorLvl3 : item.level === 2 ? mats.armorLvl2 : mats.armorLvl1;
      const helm = new THREE.Mesh(geos.helmetDome, aMat);
      helm.position.y = -2;
      propPivot.add(helm);
    } else if (item.type === 'smoke') {
      propPivot.add(new THREE.Mesh(geos.smokeLoot, mats.smokeGray));
    } else if (item.type === 'impulse') {
      propPivot.add(new THREE.Mesh(geos.impulseLoot, mats.impulseCyan));
    } else if (item.type === 'grenade') {
      propPivot.add(new THREE.Mesh(geos.fragLoot, mats.fragOrange));
    } else if (item.type === 'ammo') {
      propPivot.add(new THREE.Mesh(geos.ammoBox, mats.ammoGreen));
    } else {
      const isSoda = (item.itemKey || item.healType) === 'soda';
      if (isSoda) {
        propPivot.add(new THREE.Mesh(geos.sodaCan, mats.sodaCyan));
      } else {
        propPivot.add(
          new THREE.Mesh(geos.medBox, mats.medWhite),
          new THREE.Mesh(geos.medCrossH, mats.medRed),
          new THREE.Mesh(geos.medCrossV, mats.medRed)
        );
      }
    }

    const displayLabel = item.icon ? `${item.icon} ${item.name || item.itemKey}` : (item.name || item.itemKey || 'Eşya');
    const labelTex = getLootLabelTexture(displayLabel, accentCss);
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(44, 9.5, 1);
    labelSprite.position.set(0, 32, 0);
    labelSprite.visible = false;
    labelSprite.renderOrder = 8;
    group.add(labelSprite);

    return { group, propPivot, labelSprite, labelMat };
  };

  const dispose = () => {
    Object.values(mats).forEach(m => m.dispose());
    Object.values(geos).forEach(g => g.dispose());
    labelTexCache.forEach((tex) => tex.dispose());
    labelTexCache.clear();
  };

  return { buildWeaponMesh, createLootMesh, dispose };
}

// ==================== CHARMING ANIMATED 3D CHIBI CHARACTER RIG ====================

export function createNameplateSprite(name, isSelf) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (hpRatio, label) => {
    ctx.clearRect(0, 0, 256, 72);
    ctx.fillStyle = isSelf ? 'rgba(15, 23, 42, 0.82)' : 'rgba(15, 23, 42, 0.78)';
    drawRoundedRectPath(ctx, 18, 6, 220, 58, 18);
    ctx.fill();
    ctx.strokeStyle = isSelf ? '#38bdf8' : '#fb7185';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText((label || 'Oyuncu').slice(0, 15), 128, 26);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    drawRoundedRectPath(ctx, 34, 44, 188, 12, 6);
    ctx.fill();

    const clamped = Math.max(0, Math.min(1, hpRatio));
    ctx.fillStyle = clamped > 0.5 ? '#4ade80' : clamped > 0.25 ? '#fbbf24' : '#fb7185';
    if (clamped > 0.02) {
      drawRoundedRectPath(ctx, 34, 44, Math.max(10, 188 * clamped), 12, 6);
      ctx.fill();
    }
    tex.needsUpdate = true;
  };

  draw(1, name);

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: !isSelf,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(78, 22, 1);
  sprite.position.set(0, 68, 0);
  sprite.renderOrder = 10;

  return { sprite, draw, texture: tex, mat, lastHpBucket: 100 };
}

export function createPlayerRig(player, isSelf, assetLib) {
  const root = new THREE.Group();

  // Soft dark contact shadow right under character feet for grounded 3D realism
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(19, 20),
    new THREE.MeshBasicMaterial({ color: 0x05150a, transparent: true, opacity: 0.36, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.4;
  root.add(contactShadow);

  // Separate lowerBodyPivot (turns smoothly toward WALK direction) and upperBodyPivot (aims toward CURSOR)!
  // This makes strafing, backing up, and running look super natural and alive!
  const lowerBodyPivot = new THREE.Group();
  root.add(lowerBodyPivot);

  const upperBodyPivot = new THREE.Group();
  root.add(upperBodyPivot);

  const outfitColor = isSelf ? 0x38bdf8 : 0xf43f5e;
  const scarfColor = isSelf ? 0xfbbf24 : 0xfb923c;
  const trimColor = isSelf ? 0x0ea5e9 : 0xe11d48;

  const stealthMaterials = [];
  const makeMat = (opts) => {
    const m = lambert({ ...opts, transparent: true, opacity: 1 });
    stealthMaterials.push(m);
    return m;
  };

  // --- Articulated Legs (Restored smooth lively stride & clear foot visibility!) ---
  const pantsMat = makeMat({ color: 0x334155 });
  const bootMat = makeMat({ color: 0x1e293b });

  const makeLeg = (zOffset) => {
    const hip = new THREE.Group();
    hip.position.set(0, 12, zOffset);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 4.5, 6, 8), pantsMat);
    legMesh.position.set(0, -4.5, 0);
    hip.add(legMesh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 7.6), bootMat);
    boot.position.set(2.2, -9.5, 0);
    hip.add(boot);
    return hip;
  };

  const leftLegHip = makeLeg(-6.2);
  const rightLegHip = makeLeg(6.2);
  lowerBodyPivot.add(leftLegHip, rightLegHip);

  // --- Smooth Rounded Tactical Torso (Clean silhouette + tactical backpack & visor!) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 11, 0);
  upperBodyPivot.add(torsoPivot);

  const torsoMat = makeMat({ color: outfitColor });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(13, 8, 8, 14), torsoMat);
  torso.position.set(0, 11, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Sleek Tactical Collar Scarf
  const scarfMat = makeMat({ color: scarfColor });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(10.2, 2.8, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 20.5, 0);
  torsoPivot.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.8, 6.0), scarfMat);
  scarfTail.position.set(-12, 18.5, 0);
  scarfTail.rotation.z = 0.35;
  torsoPivot.add(scarfTail);

  // Tactical Military Backpack on back (-X)
  const packMat = makeMat({ color: 0x334155 });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(9.0, 14.5, 14.5), packMat);
  pack.position.set(-12.2, 11.5, 0);
  pack.castShadow = true;
  torsoPivot.add(pack);
  const packStrap = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.8, 15.0), makeMat({ color: 0xf59e0b }));
  packStrap.position.set(-12.2, 14.5, 0);
  torsoPivot.add(packStrap);

  // Armor Vest (chunky tactical vest when vestLevel > 0)
  const vestMat = makeMat({ color: 0x2563eb });
  const vestMesh = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 14.4, 15.5, 14), vestMat);
  vestMesh.position.set(0, 11, 0);
  vestMesh.visible = false;
  torsoPivot.add(vestMesh);

  // --- Stylized Heroic Tactical Head (Sleek visor goggles) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 29.5, 0);
  torsoPivot.add(headPivot);

  const skinMat = makeMat({ color: 0xf1c7a1 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(10.4, 14, 12), skinMat);
  head.castShadow = true;
  headPivot.add(head);

  // Sleek Tactical Combat Visor / Goggles facing +X (replaces babyish rosy cheeks!)
  const visorMat = makeMat({ color: 0x0f172a });
  const visorLensMat = makeMat({ color: isSelf ? 0x38bdf8 : 0xf43f5e, emissive: isSelf ? 0x0284c7 : 0xbe123c, emissiveIntensity: 0.45 });
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.8, 15.2), visorMat);
  goggleFrame.position.set(8.6, 1.4, 0);
  headPivot.add(goggleFrame);
  const goggleLens = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 13.4), visorLensMat);
  goggleLens.position.set(10.2, 1.4, 0);
  headPivot.add(goggleLens);

  // Sleek Tactical Hair / Cap when no helmet
  const hairMat = makeMat({ color: isSelf ? 0x1e293b : 0x450a0a });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(11.0, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairCap.position.set(-0.4, 1.0, 0);
  headPivot.add(hairCap);

  // Tactical Combat Helmet (when helmetLevel > 0)
  const helmetMat = makeMat({ color: 0x334155 });
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(12.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.60),
    helmetMat
  );
  helmetMesh.position.set(0, 1.0, 0);
  helmetMesh.visible = false;
  headPivot.add(helmetMesh);

  // Cute Selectable Cosmetic 3D Hats (Feature 8: pirate, astronaut, ninja, chef, crown!)
  const hatId = player.hat || 'none';
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 9.5, 0);
  if (hatId === 'crown') {
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 7.2, 5.5, 8), makeMat({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 }));
    hatGroup.add(crownBase);
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.0, 5), makeMat({ color: 0xfde047, metalness: 0.7, roughness: 0.25 }));
      spike.position.set(Math.cos(ang) * 6.5, 4.2, Math.sin(ang) * 6.5);
      hatGroup.add(spike);
    }
  } else if (hatId === 'pirate') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.5, 2.2, 12), makeMat({ color: 0x1e293b, roughness: 0.75 }));
    const top = new THREE.Mesh(new THREE.BoxGeometry(15, 7.5, 16), makeMat({ color: 0x0f172a, roughness: 0.75 }));
    top.position.y = 4;
    const emblem = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), makeMat({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35 }));
    emblem.position.set(8.2, 4.5, 0);
    hatGroup.add(brim, top, emblem);
  } else if (hatId === 'chef') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 4.5, 12), makeMat({ color: 0xffffff, roughness: 0.6 }));
    const puff = new THREE.Mesh(new THREE.SphereGeometry(11.5, 12, 10), makeMat({ color: 0xf8fafc, roughness: 0.65 }));
    puff.position.y = 7.5;
    puff.scale.set(1.05, 0.85, 1.05);
    hatGroup.add(band, puff);
  } else if (hatId === 'astronaut') {
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(14.8, 12, 10),
      lambert({ color: 0x38bdf8, transparent: true, opacity: 0.35, depthWrite: false })
    );
    visor.position.y = -8.5;
    hatGroup.add(visor);
  } else if (hatId === 'ninja') {
    const headband = new THREE.Mesh(new THREE.TorusGeometry(12.2, 2.0, 8, 20), makeMat({ color: 0xef4444, roughness: 0.65 }));
    headband.rotation.x = Math.PI / 2;
    headband.position.y = -3.8;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 8.5), makeMat({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 }));
    plate.position.set(12.6, -3.8, 0);
    hatGroup.add(headband, plate);
  }
  headPivot.add(hatGroup);

  // --- Articulated Arms / Hands (Shoulder pivots for smooth natural running swing!) ---
  const handGeo = new THREE.SphereGeometry(5.0, 10, 10);
  const sleeveMat = makeMat({ color: outfitColor, roughness: 0.52 });

  const makeArm = (zOffset) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 16, zOffset);
    const armCyl = new THREE.Mesh(new THREE.CapsuleGeometry(3.6, 5, 6, 8), sleeveMat);
    armCyl.position.set(4, -2, 0);
    armCyl.rotation.z = Math.PI / 3;
    armCyl.castShadow = true;
    shoulder.add(armCyl);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(11, -3.5, 0);
    hand.castShadow = true;
    shoulder.add(hand);
    return { shoulder, hand };
  };

  const leftArm = makeArm(-14.5);
  const rightArm = makeArm(14.5);
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Weapon Holder + 3D Muzzle Flash Star Mesh!
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(6, 13, 6);
  torsoPivot.add(weaponGroup);

  const weaponMeshes = {};
  ['m9', 'm870', 'ak47', 'm4a1', 'mosin', 'mp5', 'awm', 'rpg', 'grenade', 'smoke', 'impulse'].forEach((wId) => {
    const wm = assetLib.buildWeaponMesh(wId, false);
    wm.visible = false;
    weaponGroup.add(wm);
    weaponMeshes[wId] = wm;
  });

  const muzzleFlash = new THREE.Group();
  const mfCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(7.5, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfef9c3).multiplyScalar(2.1), toneMapped: false })
  );
  const mfFlare = new THREE.Mesh(
    new THREE.ConeGeometry(6.5, 22, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf97316).multiplyScalar(1.9), toneMapped: false, transparent: true, opacity: 0.9 })
  );
  mfFlare.rotation.z = -Math.PI / 2;
  mfFlare.position.x = 11;
  muzzleFlash.add(mfCore, mfFlare);
  muzzleFlash.position.set(42, 1, 0);
  muzzleFlash.visible = false;
  weaponGroup.add(muzzleFlash);

  // 3D Drop-In Parachute Canopy + 4 Suspension Cords (visible during match start / respawn descent!)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 18, 0);
  parachuteGroup.visible = false;
  const chuteWhiteMat = lambert({ color: 0xf8fafc, side: THREE.DoubleSide });
  const chuteAccentMat = lambert({ color: isSelf ? 0x0ea5e9 : 0xef4444, side: THREE.DoubleSide });
  const chuteRopeMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });

  const chuteDome = new THREE.Mesh(
    new THREE.SphereGeometry(42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.50),
    chuteWhiteMat
  );
  chuteDome.position.y = 66;
  chuteDome.scale.set(1.06, 0.72, 1.06);
  chuteDome.castShadow = true;
  parachuteGroup.add(chuteDome);

  // Two contrasting parachute stripes for unmistakable aerial readability
  [0, Math.PI].forEach(phiStart => {
    const stripe = new THREE.Mesh(
      new THREE.SphereGeometry(42.6, 12, 8, phiStart, Math.PI * 0.48, 0, Math.PI * 0.50),
      chuteAccentMat
    );
    stripe.position.y = 66;
    stripe.scale.set(1.06, 0.72, 1.06);
    parachuteGroup.add(stripe);
  });

  // 4 Suspension Lines connecting canopy rim down to backpack harness
  const ropeGeo = new THREE.CylinderGeometry(0.65, 0.65, 68, 4);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const rope = new THREE.Mesh(ropeGeo, chuteRopeMat);
    rope.position.set(sx * 14, 34, sz * 14);
    rope.rotation.z = -sx * 0.34;
    rope.rotation.x = sz * 0.34;
    parachuteGroup.add(rope);
  });
  torsoPivot.add(parachuteGroup);

  // Ground team indicator ring
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 23, 28),
    new THREE.MeshBasicMaterial({ color: trimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.7;
  root.add(baseRing);

  // Soft Ground Landing Ring underneath player while parachuting!
  const landTargetRing = new THREE.Mesh(
    new THREE.RingGeometry(24, 32, 28),
    new THREE.MeshBasicMaterial({ color: isSelf ? 0x38bdf8 : 0xfca5a5, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
  );
  landTargetRing.rotation.x = -Math.PI / 2;
  landTargetRing.position.y = 1.2;
  landTargetRing.visible = false;
  root.add(landTargetRing);

  // Translucent Golden Shield Bubble Sphere (inspired by the reference video!)
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(31, 14, 10),
    lambert({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    })
  );
  shieldBubble.position.y = 24;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Reload progress ring on ground
  const reloadRing = new THREE.Mesh(
    new THREE.RingGeometry(24, 29, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  reloadRing.rotation.x = -Math.PI / 2;
  reloadRing.position.y = 1.6;
  reloadRing.visible = false;
  root.add(reloadRing);

  // Water ripple ring when wading
  const waterRing = new THREE.Mesh(
    new THREE.RingGeometry(21, 26, 28),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  waterRing.rotation.x = -Math.PI / 2;
  waterRing.position.y = 1.1;
  waterRing.visible = false;
  root.add(waterRing);

  // Floating Name + HP Sprite
  const nameplate = createNameplateSprite(`${player.avatar || ''} ${player.name || 'Oyuncu'}`, isSelf);
  root.add(nameplate.sprite);

  // Cute Floating 3D Emote Bubble Sprite (Feature 8)
  const emoteCanvas = document.createElement('canvas');
  emoteCanvas.width = 256;
  emoteCanvas.height = 84;
  const emoteCtx = emoteCanvas.getContext('2d');
  const emoteTex = new THREE.CanvasTexture(emoteCanvas);
  emoteTex.colorSpace = THREE.SRGBColorSpace;
  const emoteMat = new THREE.SpriteMaterial({ map: emoteTex, transparent: true, depthTest: false });
  const emoteSprite = new THREE.Sprite(emoteMat);
  emoteSprite.scale.set(84, 28, 1);
  emoteSprite.position.set(0, 96, 0);
  emoteSprite.visible = false;
  emoteSprite.renderOrder = 14;
  root.add(emoteSprite);

  const drawEmote = (icon, label) => {
    emoteCtx.clearRect(0, 0, 256, 84);
    emoteCtx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    drawRoundedRectPath(emoteCtx, 12, 8, 232, 60, 22);
    emoteCtx.fill();
    emoteCtx.strokeStyle = '#f59e0b';
    emoteCtx.lineWidth = 5;
    emoteCtx.stroke();
    emoteCtx.font = '900 24px Inter, system-ui, sans-serif';
    emoteCtx.textAlign = 'center';
    emoteCtx.textBaseline = 'middle';
    emoteCtx.fillStyle = '#0f172a';
    emoteCtx.fillText(`${icon} ${label}`, 128, 39);
    emoteTex.needsUpdate = true;
  };

  return {
    root,
    lowerBodyPivot,
    upperBodyPivot,
    torsoPivot,
    headPivot,
    leftLegHip,
    rightLegHip,
    leftArm,
    rightArm,
    scarfTail,
    hairCap,
    hatGroup,
    vestMesh,
    vestMat,
    helmetMesh,
    helmetMat,
    weaponGroup,
    weaponMeshes,
    muzzleFlash,
    muzzleFlashTimer: 0,
    recoilOffset: 0,
    parachuteGroup,
    landTargetRing,
    shieldBubble,
    reloadRing,
    waterRing,
    contactShadow,
    nameplate,
    emoteSprite,
    emoteTex,
    emoteMat,
    drawEmote,
    lastEmoteId: null,
    stealthMaterials,
    walkPhase: 0,
    runBlend: 0,
    moveAngle: player.angle || 0,
    dustTimer: 0,
    prevX: player.x,
    prevZ: player.y
  };
}

// ==================== NEW 3D WORLD PROPS: SCOOTERS, AIRDROPS & JUMP PADS ====================

export function createScooterMesh(colorHex = '#facc15') {
  const g = new THREE.Group();
  const bodyMat = lambert({ color: colorHex });
  const darkMat = lambert({ color: 0x1e293b });
  const tireMat = lambert({ color: 0x0f172a });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 4.2, 13), bodyMat);
  deck.position.set(0, 7.5, 0);
  deck.castShadow = true;
  g.add(deck);

  const gripPad = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 10), darkMat);
  gripPad.position.set(-2, 10.0, 0);
  g.add(gripPad);

  const wheelGeo = new THREE.CylinderGeometry(6.2, 6.2, 4.8, 12);
  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.rotation.x = Math.PI / 2;
  rearWheel.position.set(-15, 6.2, 0);
  g.add(rearWheel);

  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.rotation.x = Math.PI / 2;
  frontWheel.position.set(16, 6.2, 0);
  g.add(frontWheel);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 28, 10), darkMat);
  stem.position.set(14, 21, 0);
  stem.rotation.z = 0.22;
  stem.castShadow = true;
  g.add(stem);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 22, 8), bodyMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(11, 34, 0);
  g.add(handlebar);

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(2.8, 8, 8), lightMat);
  headlight.position.set(15.5, 31, 0);
  g.add(headlight);

  const taillight = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 7.0), tailMat);
  taillight.position.set(-17.5, 8.2, 0);
  g.add(taillight);

  return g;
}

export function createAirdropMesh() {
  const root = new THREE.Group();

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(12, 24, 340, 12, 1, true), beamMat);
  beam.position.y = 170;
  root.add(beam);

  const crateGroup = new THREE.Group();
  root.add(crateGroup);

  const boxMat = lambert({ color: 0xdc2626 });
  const goldMat = lambert({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(48, 42, 48), boxMat);
  crate.position.y = 21;
  crate.castShadow = true;
  crate.receiveShadow = true;
  crateGroup.add(crate);

  const band1 = new THREE.Mesh(new THREE.BoxGeometry(51, 8, 51), goldMat);
  band1.position.y = 21;
  crateGroup.add(band1);
  const band2 = new THREE.Mesh(new THREE.BoxGeometry(10, 44, 51), goldMat);
  band2.position.y = 21;
  crateGroup.add(band2);

  const chuteGroup = new THREE.Group();
  chuteGroup.position.y = 95;
  const chuteMat = lambert({ color: 0xffffff, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(52, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), chuteMat);
  chuteGroup.add(dome);
  const stripe = new THREE.Mesh(
    new THREE.SphereGeometry(52.6, 12, 8, 0, Math.PI * 0.5, 0, Math.PI * 0.52),
    lambert({ color: 0xef4444, side: THREE.DoubleSide })
  );
  chuteGroup.add(stripe);
  crateGroup.add(chuteGroup);

  const landRing = new THREE.Mesh(
    new THREE.RingGeometry(36, 46, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  landRing.rotation.x = -Math.PI / 2;
  landRing.position.y = 1.6;
  root.add(landRing);

  return { root, crateGroup, chuteGroup, beam, landRing };
}

export function createJumpPadMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(42, 46, 7, 8),
    lambert({ color: 0x1e293b })
  );
  base.position.y = 3.5;
  base.receiveShadow = true;
  g.add(base);

  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(34, 34, 8.5, 8),
    lambert({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 })
  );
  glow.position.y = 4.2;
  g.add(glow);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(24, 31, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 14;
  g.add(ring);

  return { group: g, ring };
}

export function createMissileMesh() {
  const g = new THREE.Group();
  const bodyMat = lambert({ color: 0xf1f5f9 });
  const redMat = lambert({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.45 });
  const darkMat = lambert({ color: 0x1e293b });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });

  // Pointing downward (-Y) as it dives from the sky!
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 34, 10), bodyMat);
  g.add(fuselage);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 7, 10), redMat);
  stripe.position.y = 5;
  g.add(stripe);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(6.5, 16, 10), redMat);
  nose.rotation.x = Math.PI;
  nose.position.y = -25;
  g.add(nose);

  // 4 Stabilizer Tail Fins
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 13, 12), darkMat);
    const ang = (i * Math.PI) / 2;
    fin.position.set(Math.cos(ang) * 7.5, 13, Math.sin(ang) * 7.5);
    fin.rotation.y = -ang;
    g.add(fin);
  }

  // Bright Glowing Rocket Thruster Flame Cone at tail (+Y)
  const flameInner = new THREE.Mesh(new THREE.ConeGeometry(5.5, 22, 8), flameMat);
  flameInner.position.y = 28;
  g.add(flameInner);

  const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(8.5, 34, 8), flameOuterMat);
  flameOuter.position.y = 34;
  g.add(flameOuter);

  return { group: g, flameOuter };
}
