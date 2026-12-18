import * as THREE from 'three';

/**
 * Stylized, Charming & Vibrant 100% Procedural 3D Assets for Survival 3D
 * Inspired by playful stylized 3D adventure / diorama art: warm sunlight, soft shadows,
 * cozy chunky architecture, lush rounded foliage, expressive animated chibi characters,
 * and shared GPU material/texture pools for locked 60 FPS online performance.
 */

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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Vibrant sunlit emerald-meadow base (warm, inviting, lively!)
  ctx.fillStyle = '#4c9a45';
  ctx.fillRect(0, 0, size, size);

  // Soft painterly sunlight meadow patches
  for (let i = 0; i < 360; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 34;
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

  // Stylized cute grass tuft strokes
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.45
      ? 'rgba(167, 232, 114, 0.32)'
      : 'rgba(38, 92, 42, 0.22)';
    ctx.fillRect(x, y, 2.5, 6);
  }

  // Tiny charming wildflowers scattered on meadow
  const flowerColors = ['#fef08a', '#ffffff', '#fbcfe8', '#fde047'];
  for (let i = 0; i < 42; i++) {
    const fx = Math.random() * size;
    const fy = Math.random() * size;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 2.4 + Math.random() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Very subtle soft sector lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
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

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#fde047';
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

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 42, size, 8);
  ctx.fillRect(0, 202, size, 8);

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

export function createSharedAssetLibrary() {
  const mats = {
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x263449, roughness: 0.32, metalness: 0.65 }),
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.36, metalness: 0.58 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65, metalness: 0.05 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 }),
    holoBlue: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 }),
    scopePurple: new THREE.MeshStandardMaterial({ color: 0x9333ea, metalness: 0.55, roughness: 0.25, emissive: 0x6b21a8, emissiveIntensity: 0.4 }),
    fragGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45, metalness: 0.2 }),
    fragOrange: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.25, emissive: 0xc2410c, emissiveIntensity: 0.35 }),
    goldPin: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 }),
    ammoGreen: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55, metalness: 0.2 }),
    sodaCyan: new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.45, roughness: 0.2, emissive: 0x06b6d4, emissiveIntensity: 0.4 }),
    medWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }),
    medRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    lootDisc: new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.60 }),
    ringWeapon: new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.90 }),
    ringScope: new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.90 }),
    ringArmor: new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.90 }),
    ringGrenade: new THREE.MeshBasicMaterial({ color: 0xfb923c, side: THREE.DoubleSide, transparent: true, opacity: 0.90 }),
    ringHeal: new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.90 }),
    armorLvl1: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.35 }),
    armorLvl2: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.4 }),
    armorLvl3: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.5 })
  };

  const geos = {
    lootRing: new THREE.RingGeometry(16, 22, 24),
    lootDisc: new THREE.CircleGeometry(16, 20),
    scopeTube: new THREE.CylinderGeometry(4.5, 5.5, 19, 12),
    vestBox: new THREE.BoxGeometry(17, 17, 11),
    helmetDome: new THREE.SphereGeometry(10.5, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    fragLoot: new THREE.DodecahedronGeometry(8.5, 1),
    ammoBox: new THREE.BoxGeometry(17, 11, 13),
    sodaCan: new THREE.CylinderGeometry(5.8, 5.8, 16, 12),
    medBox: new THREE.BoxGeometry(17, 12, 15),
    medCrossH: new THREE.BoxGeometry(9.5, 2.8, 15.5),
    medCrossV: new THREE.BoxGeometry(2.8, 9.5, 15.5)
  };

  // Cache label SpriteMaterials by `${label}|${accentCss}`
  const labelCache = new Map();
  const getLootLabelMaterial = (labelText, accentCss) => {
    const key = `${labelText}|${accentCss}`;
    if (labelCache.has(key)) return labelCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 50;
    const lctx = canvas.getContext('2d');
    lctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    drawRoundedRectPath(lctx, 10, 6, 236, 38, 14);
    lctx.fill();
    lctx.strokeStyle = accentCss;
    lctx.lineWidth = 3.5;
    lctx.stroke();
    lctx.font = '800 19px Inter, system-ui, sans-serif';
    lctx.fillStyle = '#ffffff';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText((labelText || 'Eşya').slice(0, 18), 128, 26);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
    labelCache.set(key, { mat, tex });
    return { mat, tex };
  };

  const buildWeaponMesh = (weaponId, castShadow = true) => {
    const g = new THREE.Group();
    const { darkMetal, gunmetal, wood, accent, holoBlue, scopePurple, fragGreen, goldPin } = mats;

    if (weaponId === 'm9') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 4), darkMetal);
      slide.position.set(14, 0, 0);
      g.add(slide);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(4.8, 7.5, 3.6), accent);
      grip.position.set(8, -4, 0);
      grip.rotation.z = 0.25;
      g.add(grip);
    } else if (weaponId === 'm870') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(11, 5.5, 4.4), wood);
      stock.position.set(6, -1, 0);
      g.add(stock);
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 5.5, 4.8), darkMetal);
      body.position.set(17, 0, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 20, 10), gunmetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(30, 1, 0);
      g.add(barrel);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.2, 4.8), wood);
      pump.position.set(27, -1.6, 0);
      g.add(pump);
    } else if (weaponId === 'ak47') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(11, 5.5, 4.2), wood);
      stock.position.set(6, -1, 0);
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(15, 5.5, 4.6), darkMetal);
      receiver.position.set(18, 0, 0);
      g.add(receiver);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 4.3), wood);
      handguard.position.set(29, -0.3, 0);
      g.add(handguard);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 14, 8), gunmetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(38, 0.5, 0);
      g.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(4.8, 10.5, 3.8), accent);
      mag.position.set(22, -6.5, 0);
      mag.rotation.z = -0.3;
      g.add(mag);
    } else if (weaponId === 'm4a1') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(10, 5.8, 4.2), accent);
      stock.position.set(6, 0, 0);
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(16, 5.8, 4.8), darkMetal);
      receiver.position.set(18, 0, 0);
      g.add(receiver);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 4.5, 4.4), gunmetal);
      rail.position.set(31, 0.2, 0);
      g.add(rail);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 10, 8), accent);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(41, 0.4, 0);
      g.add(barrel);
      const holo = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.4, 3.5), holoBlue);
      holo.position.set(19, 4.0, 0);
      g.add(holo);
    } else if (weaponId === 'mosin') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(28, 5.0, 4.2), wood);
      body.position.set(18, -0.4, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 24, 8), darkMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(39, 0.8, 0);
      g.add(barrel);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.0, 12.5, 10), scopePurple);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(22, 4.4, 0);
      g.add(scope);
    } else if (weaponId === 'mp5') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5.4, 4.5), darkMetal);
      body.position.set(17, 0, 0);
      g.add(body);
      const supp = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 9, 8), accent);
      supp.rotation.z = Math.PI / 2;
      supp.position.set(29, 0.3, 0);
      g.add(supp);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(3.6, 9.5, 3.3), gunmetal);
      mag.position.set(21, -6, 0);
      mag.rotation.z = -0.2;
      g.add(mag);
    } else if (weaponId === 'grenade') {
      const frag = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 1), fragGreen);
      frag.position.set(17, 1, 5);
      g.add(frag);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 6), goldPin);
      pin.position.set(17, 6.8, 5);
      g.add(pin);
    }

    if (castShadow) {
      g.traverse(child => {
        if (child.isMesh) child.castShadow = true;
      });
    }
    return g;
  };

  const weaponPrototypes = {};
  ['m9', 'm870', 'ak47', 'm4a1', 'mosin', 'mp5'].forEach(wId => {
    weaponPrototypes[wId] = buildWeaponMesh(wId, false);
  });

  const createLootMesh = (item) => {
    const group = new THREE.Group();

    const ringMat = item.type === 'weapon'
      ? mats.ringWeapon
      : item.type === 'scope'
      ? mats.ringScope
      : (item.type === 'helmet' || item.type === 'vest')
      ? mats.ringArmor
      : item.type === 'grenade'
      ? mats.ringGrenade
      : mats.ringHeal;

    const accentCss = item.type === 'weapon'
      ? '#fde047'
      : item.type === 'scope'
      ? '#c084fc'
      : (item.type === 'helmet' || item.type === 'vest')
      ? '#38bdf8'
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
    propPivot.position.y = 16;
    group.add(propPivot);

    if (item.type === 'weapon') {
      const proto = weaponPrototypes[item.itemKey] || weaponPrototypes.ak47;
      const wm = proto.clone();
      wm.scale.set(0.84, 0.84, 0.84);
      wm.position.set(-16, 0, 0);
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

    const { mat: labelMat } = getLootLabelMaterial(item.name || item.itemKey || 'Eşya', accentCss);
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(66, 13, 1);
    labelSprite.position.set(0, 34, 0);
    labelSprite.renderOrder = 5;
    group.add(labelSprite);

    return { group, propPivot };
  };

  const dispose = () => {
    Object.values(mats).forEach(m => m.dispose());
    Object.values(geos).forEach(g => g.dispose());
    labelCache.forEach(({ mat, tex }) => {
      mat.dispose();
      tex.dispose();
    });
    labelCache.clear();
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
    const m = new THREE.MeshStandardMaterial({ ...opts, transparent: true, opacity: 1 });
    stealthMaterials.push(m);
    return m;
  };

  // --- Articulated Cute Legs (Hip Pivots so legs swing naturally!) ---
  const pantsMat = makeMat({ color: 0x334155, roughness: 0.78 });
  const shoeMat = makeMat({ color: 0x7c2d12, roughness: 0.7 });

  const makeLeg = (zOffset) => {
    const hip = new THREE.Group();
    hip.position.set(0, 12, zOffset);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 4.5, 6, 8), pantsMat);
    legMesh.position.set(0, -4.5, 0);
    legMesh.castShadow = true;
    hip.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 7.6), shoeMat);
    shoe.position.set(2.2, -9.5, 0);
    shoe.castShadow = true;
    hip.add(shoe);
    return hip;
  };

  const leftLegHip = makeLeg(-6.2);
  const rightLegHip = makeLeg(6.2);
  lowerBodyPivot.add(leftLegHip, rightLegHip);

  // --- Upper Body Torso (Cute rounded capsule + adventurer backpack + scarf!) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 11, 0);
  upperBodyPivot.add(torsoPivot);

  const torsoMat = makeMat({ color: outfitColor, roughness: 0.48, metalness: 0.06 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(13, 8, 8, 14), torsoMat);
  torso.position.set(0, 11, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Cute Cozy Scarf / Collar Ring
  const scarfMat = makeMat({ color: scarfColor, roughness: 0.65 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(10.2, 3.0, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 20.5, 0);
  scarf.castShadow = true;
  torsoPivot.add(scarf);

  // Little fluttering scarf tail at back!
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 6.5), scarfMat);
  scarfTail.position.set(-12, 18.5, 0);
  scarfTail.rotation.z = 0.35;
  scarfTail.castShadow = true;
  torsoPivot.add(scarfTail);

  // Cute Adventurer Backpack on back (-X)
  const packMat = makeMat({ color: 0x92400e, roughness: 0.72 });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(9.5, 14, 15), packMat);
  pack.position.set(-12.5, 11.5, 0);
  pack.castShadow = true;
  torsoPivot.add(pack);
  const packStrap = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 15.5), makeMat({ color: 0xfbbf24, roughness: 0.5 }));
  packStrap.position.set(-12.5, 14.5, 0);
  torsoPivot.add(packStrap);

  // Armor Vest (chunky stylized tactical vest when vestLevel > 0)
  const vestMat = makeMat({ color: 0x2563eb, roughness: 0.4, metalness: 0.3 });
  const vestMesh = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 15.2, 13.5, 12), vestMat);
  vestMesh.position.set(0, 11, 0);
  vestMesh.visible = false;
  vestMesh.castShadow = true;
  torsoPivot.add(vestMesh);

  // --- Cute Chibi Head with Expressive Eyes & Rosy Cheeks! ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 29, 0);
  torsoPivot.add(headPivot);

  const skinMat = makeMat({ color: 0xfde2b8, roughness: 0.55 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(12.2, 16, 14), skinMat);
  head.castShadow = true;
  headPivot.add(head);

  // Cute chunky dark eyes facing +X
  const eyeMat = makeMat({ color: 0x0f172a, roughness: 0.15, metalness: 0.4 });
  const eyeShineMat = makeMat({ color: 0xffffff, roughness: 0.1 });
  [-4.4, 4.4].forEach(ez => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 10), eyeMat);
    eye.position.set(10.8, 1.2, ez);
    headPivot.add(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.75, 6, 6), eyeShineMat);
    shine.position.set(12.4, 2.0, ez - 0.6);
    headPivot.add(shine);
  });

  // Rosy cheeks
  const cheekMat = makeMat({ color: 0xfb7185, roughness: 0.7 });
  [-6.8, 6.8].forEach(cz => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1.7, 8, 8), cheekMat);
    cheek.scale.set(0.6, 0.7, 1.1);
    cheek.position.set(10.2, -1.8, cz);
    headPivot.add(cheek);
  });

  // Cute Hair Cap / Beanie when no helmet
  const hairMat = makeMat({ color: isSelf ? 0x1e3a8a : 0x7f1d1d, roughness: 0.7 });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(12.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairCap.position.set(-0.6, 0.8, 0);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  // Tactical Helmet (chunky rounded helmet when helmetLevel > 0)
  const helmetMat = makeMat({ color: 0x334155, roughness: 0.35, metalness: 0.45 });
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(14.0, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat
  );
  helmetMesh.position.set(0, 0.8, 0);
  helmetMesh.visible = false;
  helmetMesh.castShadow = true;
  headPivot.add(helmetMesh);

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

  // Weapon Holder
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(6, 12, 6);
  torsoPivot.add(weaponGroup);

  const weaponMeshes = {};
  ['m9', 'm870', 'ak47', 'm4a1', 'mosin', 'mp5', 'grenade'].forEach((wId) => {
    const wm = assetLib.buildWeaponMesh(wId, true);
    wm.visible = false;
    weaponGroup.add(wm);
    weaponMeshes[wId] = wm;
  });

  // Ground team indicator ring
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 23, 28),
    new THREE.MeshBasicMaterial({ color: trimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.7;
  root.add(baseRing);

  // Translucent Golden Shield Bubble Sphere (inspired by the reference video!)
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(31, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.1,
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
    vestMesh,
    vestMat,
    helmetMesh,
    helmetMat,
    weaponGroup,
    weaponMeshes,
    shieldBubble,
    reloadRing,
    waterRing,
    contactShadow,
    nameplate,
    stealthMaterials,
    walkPhase: 0,
    runBlend: 0,
    moveAngle: player.angle || 0,
    dustTimer: 0,
    prevX: player.x,
    prevZ: player.y
  };
}
