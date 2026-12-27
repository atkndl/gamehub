import * as THREE from 'three';

/**
 * 4 Visual Themes for Survival 3D:
 * - forest:   Taktik Orman (Reference Image 1 — olive-moss grass, evergreen tiered pine trees, military concrete, orange-red zone)
 * - desert:   Çöl Fırtınası (Reference Image 2 — ochre sand dunes, saguaro cacti, weathered sandstone & rust containers, sandstorm dust)
 * - arctic:   Buzul Üssü (Reference Image 3 — sculpted snowfields, snow-capped pines, steel outpost buildings, snowflakes, glowing cyan frost zone)
 * - tropical: Tropikal Ada (Classic sunlit emerald island, golden beach, leafy trees & terracotta rooftops)
 */

function makeGroundCanvasTexture(drawFn, repeat = 26) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  drawFn(ctx, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

export function getSurvivalThemePalette(themeId) {
  if (themeId === 'desert') {
    return {
      id: 'desert',
      skyHex: 0xdba068,
      fogHex: 0xe4ad75,
      fogDensity: 0.00018,
      hemiSky: 0xffedd5,
      hemiGround: 0x9a5a2c,
      hemiInt: 1.15,
      sunColor: 0xffe4b5,
      sunInt: 1.95,
      oceanHex: 0xc27b43,
      oceanEmissive: 0x9a5b2c,
      beachHex: 0xdba063,
      concreteTint: 0xd8c19e,
      roofCapHex: 0xa6835c,
      perimeterHex: 0x8a522c,
      containerColors: ['#a64b2a', '#8c3e24', '#b87333', '#7c4a32'],
      rockHex: 0x965934,
      mossCapHex: 0xc9874e,
      bushHex: 0x867442,
      berryHex: 0xd97706,
      trunkHex: 0x4d7c3f,
      treeStyle: 'cactus',
      treeCanopyHexes: [0x5a8f49, 0x4d7c3f, 0x6ba353],
      campGroundHex: 0xb6753f,
      pondWaterHex: 0x14b8a6,
      pondEmissiveHex: 0x0f766e,
      pondShoreHex: 0xe6af70,
      zoneGroundHex: 0xea580c,
      zoneWallHex: 0xf97316,
      zoneEdgeHex: 0xfed7aa,
      moteHex: 0xfde68a,
      moteOpacity: 0.68,
      moteSize: 5.0,
      moteFall: false,
      tuftHex: 0x8d7b46,
      pebbleHex: 0x8e5c38,
      minimapBg: '#b8763e',
      minimapRoadCobble: '#d4b48c',
      minimapRoadDirt: '#9a5b2c',
      minimapWater: '#14b8a6',
      createGroundTex: () => makeGroundCanvasTexture((ctx, w, h) => {
        ctx.fillStyle = '#d48d4f';
        ctx.fillRect(0, 0, w, h);
        // Sculpted low-poly desert sand facets & warm wind ripples
        for (let i = 0; i < 42; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 175, 110, 0.28)' : 'rgba(165, 92, 42, 0.18)';
          const x = (i * 53) % w;
          const y = (i * 71) % h;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 48, y + 18);
          ctx.lineTo(x + 14, y + 46);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(248, 206, 150, 0.25)';
        ctx.lineWidth = 3;
        for (let y = 18; y < h; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.quadraticCurveTo(w * 0.5, y + 12, w, y);
          ctx.stroke();
        }
      }, 24)
    };
  }

  if (themeId === 'arctic') {
    return {
      id: 'arctic',
      skyHex: 0xcbe0ee,
      fogHex: 0xd9e8f3,
      fogDensity: 0.00017,
      hemiSky: 0xf0f9ff,
      hemiGround: 0x94a3b8,
      hemiInt: 1.25,
      sunColor: 0xe0f2fe,
      sunInt: 1.75,
      oceanHex: 0x5b95b5,
      oceanEmissive: 0x38bdf8,
      beachHex: 0xdbe9f4,
      concreteTint: 0x93a8bc,
      roofCapHex: 0xe2eef8,
      perimeterHex: 0x64748b,
      containerColors: ['#334e68', '#2d6a6e', '#526577', '#3b5978'],
      rockHex: 0x9bb0c2,
      mossCapHex: 0xf8fafc,
      bushHex: 0x8ea9b8,
      berryHex: 0x38bdf8,
      trunkHex: 0x5c4636,
      treeStyle: 'snow_pine',
      treeCanopyHexes: [0x2f5249, 0x3a6156, 0x26433b],
      snowCapHex: 0xf1f5f9,
      campGroundHex: 0xcbdbe8,
      pondWaterHex: 0x7dd3fc,
      pondEmissiveHex: 0x38bdf8,
      pondShoreHex: 0xe8f1f8,
      // Iconic Glowing Cyan Frost Blizzard Zone matching Reference Image 3!
      zoneGroundHex: 0x0284c7,
      zoneWallHex: 0x38bdf8,
      zoneEdgeHex: 0xe0f2fe,
      moteHex: 0xffffff,
      moteOpacity: 0.85,
      moteSize: 5.5,
      moteFall: true, // Gently falling snowflakes!
      tuftHex: 0xa7c0d0,
      pebbleHex: 0x7b92a6,
      minimapBg: '#2c3d4f',
      minimapRoadCobble: '#94a3b8',
      minimapRoadDirt: '#64748b',
      minimapWater: '#7dd3fc',
      createGroundTex: () => makeGroundCanvasTexture((ctx, w, h) => {
        ctx.fillStyle = '#e6eff6';
        ctx.fillRect(0, 0, w, h);
        // Sculpted icy snowdrifts & crisp glacier facets
        for (let i = 0; i < 38; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(176, 204, 226, 0.34)';
          const x = (i * 61) % w;
          const y = (i * 47) % h;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 56, y + 20);
          ctx.lineTo(x + 18, y + 52);
          ctx.closePath();
          ctx.fill();
        }
      }, 24)
    };
  }

  if (themeId === 'forest') {
    return {
      id: 'forest',
      skyHex: 0x8ea48b,
      fogHex: 0xbfc9b5,
      fogDensity: 0.00014,
      hemiSky: 0xf4f6ec,
      hemiGround: 0x515f38,
      hemiInt: 1.15,
      sunColor: 0xfff3d4,
      sunInt: 1.85,
      oceanHex: 0x336b78,
      oceanEmissive: 0x1e4d59,
      beachHex: 0xbba883,
      concreteTint: 0xc2c6c9,
      roofCapHex: 0xd6d9dc,
      perimeterHex: 0x6b705c,
      containerColors: ['#8c4c36', '#526346', '#6b7280', '#7c5338'],
      rockHex: 0x7c8279,
      mossCapHex: 0x6c8046,
      bushHex: 0x4c6e38,
      berryHex: 0xd97706,
      trunkHex: 0x5c4028,
      treeStyle: 'pine',
      treeCanopyHexes: [0x3c6236, 0x4b7442, 0x31522c],
      campGroundHex: 0x6c7a48,
      pondWaterHex: 0x3b8291,
      pondEmissiveHex: 0x1e5c6b,
      pondShoreHex: 0xb8a37c,
      zoneGroundHex: 0xdc2626,
      zoneWallHex: 0xf97316,
      zoneEdgeHex: 0xfecaca,
      moteHex: 0xfef3c7,
      moteOpacity: 0.55,
      moteSize: 4.5,
      moteFall: false,
      tuftHex: 0x5c7c3d,
      pebbleHex: 0x767c74,
      minimapBg: '#52653a',
      minimapRoadCobble: '#a8a29e',
      minimapRoadDirt: '#a4885e',
      minimapWater: '#3b8291',
      createGroundTex: () => makeGroundCanvasTexture((ctx, w, h) => {
        // Multi-tone organic tactical meadow noise (replaces flat uniform checker!)
        ctx.fillStyle = '#6f8549';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 160; i++) {
          const x = (i * 59) % w;
          const y = (i * 83) % h;
          const r = 8 + (i % 22);
          ctx.fillStyle = i % 3 === 0
            ? 'rgba(132, 158, 82, 0.28)'
            : i % 3 === 1
            ? 'rgba(72, 94, 46, 0.24)'
            : 'rgba(156, 140, 88, 0.16)';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fine grass blade texture flecks
        for (let i = 0; i < 480; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(158, 186, 98, 0.30)' : 'rgba(52, 74, 34, 0.24)';
          ctx.fillRect((i * 37) % w, (i * 71) % h, 2, 4);
        }
      }, 24)
    };
  }

  // Default / 'tropical' (Classic Vibrant Sunny Island!)
  return {
    id: 'tropical',
    skyHex: 0x0c4a6e,
    fogHex: 0x7dd3fc,
    fogDensity: 0.00012,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x3f6212,
    hemiInt: 1.05,
    sunColor: 0xfff1d0,
    sunInt: 1.85,
    oceanHex: 0x0284c7,
    oceanEmissive: 0x0369a1,
    beachHex: 0xfde68a,
    concreteTint: 0xffffff,
    roofCapHex: 0xc2410c,
    perimeterHex: 0x92400e,
    containerColors: null, // Use default container hex colors
    rockHex: 0x94a3b8,
    mossCapHex: 0x65a30d,
    bushHex: 0x22c55e,
    berryHex: 0xf43f5e,
    trunkHex: 0x854d27,
    treeStyle: 'tropical',
    treeCanopyHexes: [0x22c55e, 0x16a34a, 0x4ade80],
    campGroundHex: 0x365314,
    pondWaterHex: 0x06b6d4,
    pondEmissiveHex: 0x0284c7,
    pondShoreHex: 0xfde68a,
    zoneGroundHex: 0xdc2626,
    zoneWallHex: 0xef4444,
    zoneEdgeHex: 0xffffff,
    moteHex: 0xfef3c7,
    moteOpacity: 0.55,
    moteSize: 4.5,
    moteFall: false,
    tuftHex: 0x3ba849,
    pebbleHex: 0x8e9baa,
    minimapBg: '#1f4224',
    minimapRoadCobble: '#94a3b8',
    minimapRoadDirt: '#a16207',
    minimapWater: '#06b6d4',
    createGroundTex: null // Uses existing createGrassTexture()
  };
}
