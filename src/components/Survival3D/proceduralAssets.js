import * as THREE from 'three';

/**
 * 100% Code-Generated Procedural Textures & Shared Low-Poly 3D Tactical Models for Survival 3D
 * Heavily shares geometries, materials, and cached label textures for instant startup & locked 60 FPS.
 */

// Universal rounded-rect helper (works on ALL Safari/Chrome/Firefox versions without ctx.roundRect!)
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

// ==================== PROCEDURAL PBR CANVAS TEXTURES ====================

export function createGrassTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2d4a2b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 24;
    ctx.fillStyle = Math.random() > 0.5
      ? 'rgba(54, 92, 48, 0.28)'
      : 'rgba(28, 49, 28, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5
      ? 'rgba(104, 159, 86, 0.22)'
      : 'rgba(20, 35, 22, 0.22)';
    ctx.fillRect(x, y, 2, 5);
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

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

  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 700; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.10)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.lineWidth = 3;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    const offset = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = offset; x < size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.fillRect(0, 0, size, 8);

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

  ctx.fillStyle = '#9a5b1e';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#5c330d';
  ctx.lineWidth = 4;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,210,140,0.08)' : 'rgba(40,18,4,0.12)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 24 + Math.random() * 40, 2);
  }

  ctx.strokeStyle = '#6f3e11';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(size - 16, size - 16);
  ctx.moveTo(size - 16, 16);
  ctx.lineTo(16, size - 16);
  ctx.stroke();

  ctx.strokeStyle = '#4a2508';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  ctx.fillStyle = '#334155';
  const corners = [[20, 20], [size - 20, 20], [20, size - 20], [size - 20, size - 20]];
  corners.forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContainerTexture(hexColor = '#dc2626') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x, 12, 6, size - 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(x + 6, 12, 4, size - 24);
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(0, 0, size, 14);
  ctx.fillRect(0, size - 14, size, 14);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);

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

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 96, size, 64);

  ctx.fillStyle = '#111827';
  for (let x = -64; x < size + 64; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 18, 96);
    ctx.lineTo(x - 10, 160);
    ctx.lineTo(x - 28, 160);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 44, size, 10);
  ctx.fillRect(0, 200, size, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloorTileTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 64, 64);
  ctx.strokeRect(64, 0, 64, 64);
  ctx.strokeRect(0, 64, 64, 64);
  ctx.strokeRect(64, 64, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== SHARED MATERIAL & GEOMETRY POOL (PREVENTS GPU CONTEXT LOSS!) ====================

export function createSharedAssetLibrary() {
  const mats = {
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 }),
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75, metalness: 0.05 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.5 }),
    holoBlue: new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.4 }),
    scopePurple: new THREE.MeshStandardMaterial({ color: 0x7e22ce, metalness: 0.65, roughness: 0.3, emissive: 0x581c87, emissiveIntensity: 0.3 }),
    fragGreen: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.6, metalness: 0.25 }),
    fragOrange: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5, metalness: 0.3, emissive: 0x9a3412, emissiveIntensity: 0.3 }),
    goldPin: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 }),
    ammoGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, metalness: 0.25 }),
    sodaCyan: new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.6, roughness: 0.25, emissive: 0x0891b2, emissiveIntensity: 0.3 }),
    medWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    medRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    lootDisc: new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.72 }),
    ringWeapon: new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    ringScope: new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    ringArmor: new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    ringGrenade: new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    ringHeal: new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    armorLvl1: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.4 }),
    armorLvl2: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.45 }),
    armorLvl3: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.55 })
  };

  const geos = {
    lootRing: new THREE.RingGeometry(15, 21, 20),
    lootDisc: new THREE.CircleGeometry(15, 16),
    scopeTube: new THREE.CylinderGeometry(4.2, 5.2, 18, 10),
    vestBox: new THREE.BoxGeometry(16, 17, 10),
    helmetDome: new THREE.SphereGeometry(10, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
    fragLoot: new THREE.DodecahedronGeometry(8, 0),
    ammoBox: new THREE.BoxGeometry(16, 11, 12),
    sodaCan: new THREE.CylinderGeometry(5.5, 5.5, 16, 10),
    medBox: new THREE.BoxGeometry(16, 12, 14),
    medCrossH: new THREE.BoxGeometry(9, 2.5, 14.5),
    medCrossV: new THREE.BoxGeometry(2.5, 9, 14.5)
  };

  // Cache label SpriteMaterials by `${label}_${accentCss}` (only ~18 unique textures for 123+ loot items!)
  const labelCache = new Map();
  const getLootLabelMaterial = (labelText, accentCss) => {
    const key = `${labelText}|${accentCss}`;
    if (labelCache.has(key)) return labelCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 48;
    const lctx = canvas.getContext('2d');
    lctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    drawRoundedRectPath(lctx, 12, 6, 232, 36, 10);
    lctx.fill();
    lctx.strokeStyle = accentCss;
    lctx.lineWidth = 3;
    lctx.stroke();
    lctx.font = 'bold 19px Inter, system-ui, sans-serif';
    lctx.fillStyle = '#ffffff';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText((labelText || 'Eşya').slice(0, 18), 128, 25);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    labelCache.set(key, { mat, tex });
    return { mat, tex };
  };

  // Reusable weapon mesh builder using shared materials
  const buildWeaponMesh = (weaponId, castShadow = true) => {
    const g = new THREE.Group();
    const { darkMetal, gunmetal, wood, accent, holoBlue, scopePurple, fragGreen, goldPin } = mats;

    if (weaponId === 'm9') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 3.6), darkMetal);
      slide.position.set(14, 0, 0);
      g.add(slide);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(4.5, 7, 3.2), accent);
      grip.position.set(8, -4, 0);
      grip.rotation.z = 0.25;
      g.add(grip);
    } else if (weaponId === 'm870') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 4), wood);
      stock.position.set(6, -1, 0);
      g.add(stock);
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 4.5), darkMetal);
      body.position.set(17, 0, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 20, 8), gunmetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(30, 1, 0);
      g.add(barrel);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(9, 3.8, 4.4), wood);
      pump.position.set(27, -1.6, 0);
      g.add(pump);
    } else if (weaponId === 'ak47') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 3.8), wood);
      stock.position.set(6, -1, 0);
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(15, 5.2, 4.4), darkMetal);
      receiver.position.set(18, 0, 0);
      g.add(receiver);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 4), wood);
      handguard.position.set(29, -0.3, 0);
      g.add(handguard);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 14, 8), gunmetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(38, 0.5, 0);
      g.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(4.5, 10, 3.4), accent);
      mag.position.set(22, -6.5, 0);
      mag.rotation.z = -0.3;
      g.add(mag);
    } else if (weaponId === 'm4a1') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 4), accent);
      stock.position.set(6, 0, 0);
      g.add(stock);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 4.6), darkMetal);
      receiver.position.set(18, 0, 0);
      g.add(receiver);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 4.2), gunmetal);
      rail.position.set(31, 0.2, 0);
      g.add(rail);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 10, 8), accent);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(41, 0.4, 0);
      g.add(barrel);
      const holo = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 3.2), holoBlue);
      holo.position.set(19, 3.8, 0);
      g.add(holo);
    } else if (weaponId === 'mosin') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(28, 4.6, 3.8), wood);
      body.position.set(18, -0.4, 0);
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 24, 8), darkMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(39, 0.8, 0);
      g.add(barrel);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.8, 12, 10), scopePurple);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(22, 4.2, 0);
      g.add(scope);
    } else if (weaponId === 'mp5') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 4.2), darkMetal);
      body.position.set(17, 0, 0);
      g.add(body);
      const supp = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 9, 8), accent);
      supp.rotation.z = Math.PI / 2;
      supp.position.set(29, 0.3, 0);
      g.add(supp);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9, 3), gunmetal);
      mag.position.set(21, -6, 0);
      mag.rotation.z = -0.2;
      g.add(mag);
    } else if (weaponId === 'grenade') {
      const frag = new THREE.Mesh(new THREE.DodecahedronGeometry(5.5, 0), fragGreen);
      frag.position.set(18, 0, 5);
      g.add(frag);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3, 6), goldPin);
      pin.position.set(18, 5.5, 5);
      g.add(pin);
    }

    if (castShadow) {
      g.traverse(child => {
        if (child.isMesh) child.castShadow = true;
      });
    }
    return g;
  };

  // Pre-build prototype weapon templates for instant cloning onto loot drops (zero extra materials!)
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
      ? '#fbbf24'
      : item.type === 'scope'
      ? '#a855f7'
      : (item.type === 'helmet' || item.type === 'vest')
      ? '#38bdf8'
      : item.type === 'grenade'
      ? '#f97316'
      : '#10b981';

    const ring = new THREE.Mesh(geos.lootRing, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.9;
    group.add(ring);

    const disc = new THREE.Mesh(geos.lootDisc, mats.lootDisc);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.6;
    group.add(disc);

    const propPivot = new THREE.Group();
    propPivot.position.y = 15;
    group.add(propPivot);

    if (item.type === 'weapon') {
      const proto = weaponPrototypes[item.itemKey] || weaponPrototypes.ak47;
      const wm = proto.clone();
      wm.scale.set(0.82, 0.82, 0.82);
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
    labelSprite.scale.set(64, 12, 1);
    labelSprite.position.set(0, 32, 0);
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

// ==================== 3D TACTICAL PLAYER RIG ====================

export function createNameplateSprite(name, isSelf) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (hpRatio, label) => {
    ctx.clearRect(0, 0, 256, 72);
    ctx.fillStyle = isSelf ? 'rgba(15, 23, 42, 0.85)' : 'rgba(15, 23, 42, 0.78)';
    drawRoundedRectPath(ctx, 18, 6, 220, 58, 14);
    ctx.fill();
    ctx.strokeStyle = isSelf ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = 'bold 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText((label || 'Oyuncu').slice(0, 15), 128, 26);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(34, 44, 188, 11);

    const clamped = Math.max(0, Math.min(1, hpRatio));
    ctx.fillStyle = clamped > 0.5 ? '#22c55e' : clamped > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(34, 44, 188 * clamped, 11);
    tex.needsUpdate = true;
  };

  draw(1, name);

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(78, 22, 1);
  sprite.position.set(0, 62, 0);
  sprite.renderOrder = 10;

  return { sprite, draw, texture: tex, mat, lastHpBucket: 100 };
}

export function createPlayerRig(player, isSelf, assetLib) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primaryColor = isSelf ? 0x0ea5e9 : 0xef4444;
  const trimColor = isSelf ? 0x0369a1 : 0xb91c1c;

  const stealthMaterials = [];
  const makeMat = (opts) => {
    const m = new THREE.MeshStandardMaterial({ ...opts, transparent: true, opacity: 1 });
    stealthMaterials.push(m);
    return m;
  };

  const bootMat = makeMat({ color: 0x1e293b, roughness: 0.85 });
  const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 12), bootMat);
  leftFoot.position.set(0, 4, -7);
  leftFoot.castShadow = true;
  bodyPivot.add(leftFoot);

  const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 12), bootMat);
  rightFoot.position.set(0, 4, 7);
  rightFoot.castShadow = true;
  bodyPivot.add(rightFoot);

  const torsoMat = makeMat({ color: primaryColor, roughness: 0.55, metalness: 0.1 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(14, 15.5, 22, 12), torsoMat);
  torso.position.set(0, 18, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  const vestMat = makeMat({ color: 0x2563eb, roughness: 0.45, metalness: 0.35 });
  const vestMesh = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 17, 15, 10), vestMat);
  vestMesh.position.set(0, 19, 0);
  vestMesh.visible = false;
  vestMesh.castShadow = true;
  bodyPivot.add(vestMesh);

  const skinMat = makeMat({ color: 0xfbbf24, roughness: 0.65 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(11.5, 14, 12), skinMat);
  head.position.set(0, 36, 0);
  head.castShadow = true;
  bodyPivot.add(head);

  const visorMat = makeMat({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.2, 12), visorMat);
  visor.position.set(9.8, 37, 0);
  bodyPivot.add(visor);

  const helmetMat = makeMat({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(13.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat
  );
  helmetMesh.position.set(0, 36.5, 0);
  helmetMesh.visible = false;
  helmetMesh.castShadow = true;
  bodyPivot.add(helmetMesh);

  const handGeo = new THREE.SphereGeometry(5.5, 10, 10);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(14, 21, -13);
  leftHand.castShadow = true;
  bodyPivot.add(leftHand);

  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(14, 21, 13);
  rightHand.castShadow = true;
  bodyPivot.add(rightHand);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(6, 21, 5);
  bodyPivot.add(weaponGroup);

  const weaponMeshes = {};
  ['m9', 'm870', 'ak47', 'm4a1', 'mosin', 'mp5', 'grenade'].forEach((wId) => {
    const wm = assetLib.buildWeaponMesh(wId, true);
    wm.visible = false;
    weaponGroup.add(wm);
    weaponMeshes[wId] = wm;
  });

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 23, 24),
    new THREE.MeshBasicMaterial({ color: trimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.8;
  root.add(baseRing);

  const shieldRing = new THREE.Mesh(
    new THREE.RingGeometry(24, 29, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 1.4;
  shieldRing.visible = false;
  root.add(shieldRing);

  const reloadRing = new THREE.Mesh(
    new THREE.RingGeometry(25, 30, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  reloadRing.rotation.x = -Math.PI / 2;
  reloadRing.position.y = 1.8;
  reloadRing.visible = false;
  root.add(reloadRing);

  const waterRing = new THREE.Mesh(
    new THREE.RingGeometry(22, 26, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );
  waterRing.rotation.x = -Math.PI / 2;
  waterRing.position.y = 1.2;
  waterRing.visible = false;
  root.add(waterRing);

  const nameplate = createNameplateSprite(`${player.avatar || ''} ${player.name || 'Oyuncu'}`, isSelf);
  root.add(nameplate.sprite);

  return {
    root,
    bodyPivot,
    leftFoot,
    rightFoot,
    leftHand,
    rightHand,
    vestMesh,
    vestMat,
    helmetMesh,
    helmetMat,
    weaponGroup,
    weaponMeshes,
    shieldRing,
    reloadRing,
    waterRing,
    nameplate,
    stealthMaterials,
    walkPhase: 0,
    prevX: player.x,
    prevZ: player.y
  };
}
