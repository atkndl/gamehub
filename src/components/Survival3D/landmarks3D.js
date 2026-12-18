import * as THREE from 'three';

/**
 * Iconic Stylized 3D World Landmarks for Survival 3D ("Dünya İkonları")
 * - İstanbul Boğazı & Boğaz Köprüsü (Twin-tower suspension bridge + flowing turquoise strait)
 * - Roma Trevi Aşk Çeşmesi (Baroque marble facade + dynamic animated cascading waterfalls & water jets)
 * - Eyfel Kulesi (Walkable 4-arched wrought-iron tower with twinkling Parisian lights)
 * - Büyük Giza Piramidi (Golden desert pyramid + oasis palm trees)
 * - Pisa Eğik Kulesi (Charming tilted multi-tier marble bell tower)
 * - Antik Parthenon Tapınağı (Walkable open-air marble colonnade)
 */

function makeBridgeRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 128);
  // Subtle asphalt grain
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.3)' : 'rgba(148,163,184,0.2)';
    ctx.fillRect((i * 37) % 256, (i * 59) % 128, 3, 2);
  }
  // White side edge lines
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 12, 256, 5);
  ctx.fillRect(0, 111, 256, 5);
  // Yellow double dashed highway center stripes
  ctx.fillStyle = '#facc15';
  for (let x = 8; x < 256; x += 36) {
    ctx.fillRect(x, 60, 22, 4);
    ctx.fillRect(x, 66, 22, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildAllLandmarks3D(st, parentGroup) {
  const animHandles = {
    riverStripes: [],
    treviDroplets: [],
    treviRipples: [],
    treviFalls: [],
    twinkleLights: [],
    beaconMesh: null,
    disposables: []
  };

  // Shared landmark materials (minimal GPU shader count!)
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: 0.52, metalness: 0.06 });
  const marbleWarmMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.65, metalness: 0.04 });
  const marbleShadeMat = new THREE.MeshStandardMaterial({ color: 0xcbc2b3, roughness: 0.72, metalness: 0.05 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.78, emissive: 0xca8a04, emissiveIntensity: 0.28 });
  const ironBronzeMat = new THREE.MeshStandardMaterial({ color: 0x78593c, roughness: 0.42, metalness: 0.62 });
  const ironDarkMat = new THREE.MeshStandardMaterial({ color: 0x5c432b, roughness: 0.48, metalness: 0.58 });
  const steelWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.55 });
  const bridgeRedLedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85, roughness: 0.25 });
  const cableWhiteLedMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, emissive: 0xfca5a5, emissiveIntensity: 0.55, roughness: 0.25 });
  const warmGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0, roughness: 0.15 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 });
  const pyramidMat = new THREE.MeshStandardMaterial({ color: 0xd9a04b, roughness: 0.82, flatShading: true });
  const woodBridgeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const woodRailMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const turquoiseWaterMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.32, roughness: 0.14, metalness: 0.3
  });
  const treviPoolMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.25
  });
  const waterStreamMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.55, transparent: true, opacity: 0.86, roughness: 0.1
  });
  const bridgeRoadTex = makeBridgeRoadTexture();
  const bridgeRoadMat = new THREE.MeshStandardMaterial({ map: bridgeRoadTex, roughness: 0.72 });

  animHandles.disposables.push(
    marbleMat, marbleWarmMat, marbleShadeMat, goldAccentMat, ironBronzeMat, ironDarkMat,
    steelWhiteMat, bridgeRedLedMat, cableWhiteLedMat, warmGlowMat, sandMat, pyramidMat,
    woodBridgeMat, woodRailMat, turquoiseWaterMat, treviPoolMat, waterStreamMat, bridgeRoadMat, bridgeRoadTex
  );

  // ==================== 1. İSTANBUL BOĞAZI (FLOWING TURQUOISE STRAIT) ====================
  (st.rivers || []).forEach(rv => {
    const group = new THREE.Group();

    // Golden coastal sandy banks on both sides of the Bosphorus
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(rv.w + 36, rv.h), sandMat);
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(rv.x + rv.w / 2, 0.32, rv.y + rv.h / 2);
    bank.receiveShadow = true;
    group.add(bank);

    // Shimmering turquoise Bosphorus channel
    const water = new THREE.Mesh(new THREE.PlaneGeometry(rv.w, rv.h), turquoiseWaterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(rv.x + rv.w / 2, 0.72, rv.y + rv.h / 2);
    water.receiveShadow = true;
    group.add(water);

    // Animated flowing current foam streaks gliding gently south!
    const stripeGeo = new THREE.PlaneGeometry(14, 95);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.36, depthWrite: false });
    animHandles.disposables.push(stripeGeo, stripeMat);

    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(stripeGeo, stripeMat);
      m.rotation.x = -Math.PI / 2;
      const laneOff = ((i % 3) - 1) * (rv.w * 0.27);
      const startZ = (i / 34) * rv.h;
      m.position.set(rv.x + rv.w / 2 + laneOff, 1.05, startZ);
      group.add(m);
      animHandles.riverStripes.push({ mesh: m, minZ: rv.y, maxZ: rv.y + rv.h, speed: 55 + (i % 3) * 18 });
    }

    parentGroup.add(group);
  });

  // ==================== 2. İSTANBUL BOĞAZ KÖPRÜSÜ & AHŞAP GEÇİTLER ====================
  (st.bridges || []).forEach(br => {
    const cx = br.x + br.w / 2;
    const cz = br.y + br.h / 2;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    if (br.style === 'bosphorus') {
      // Elevated sleek highway bridge deck
      const deckY = 10;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 6, br.h - 14), bridgeRoadMat);
      deck.position.set(0, deckY - 3, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);

      // Gentle entrance ramps at both ends
      [-1, 1].forEach(side => {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(28, 4, br.h - 16), bridgeRoadMat);
        ramp.position.set(side * (br.w / 2 + 12), deckY * 0.45, 0);
        ramp.rotation.z = -side * 0.28;
        ramp.receiveShadow = true;
        g.add(ramp);
      });

      // White steel guardrails + Turkish red LED strips along bridge sides
      [-1, 1].forEach(zSide => {
        const railZ = zSide * (br.h / 2 - 9);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(br.w, 6, 4), steelWhiteMat);
        rail.position.set(0, deckY + 4, railZ);
        g.add(rail);

        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(br.w - 10, 2.2, 5.2), bridgeRedLedMat);
        ledStrip.position.set(0, deckY + 1.5, railZ);
        g.add(ledStrip);
      });

      // TWIN ICONIC BOSPHORUS SUSPENSION TOWERS (European West Bank & Anatolian East Bank!)
      const towerSpanX = 96;
      const towerH = 195;
      const legZ = br.h / 2 - 4;

      [-towerSpanX, towerSpanX].forEach(tx => {
        // Two tall tapered steel portal legs per tower
        [-legZ, legZ].forEach(tz => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(12, towerH, 12), steelWhiteMat);
          leg.position.set(tx, towerH / 2, tz);
          leg.castShadow = true;
          g.add(leg);

          // Red/white iconic glowing beacon cap on each tower summit
          const cap = new THREE.Mesh(new THREE.SphereGeometry(5.5, 10, 8), bridgeRedLedMat);
          cap.position.set(tx, towerH + 4, tz);
          g.add(cap);
          animHandles.twinkleLights.push({ mesh: cap, phase: tx * 0.05 + tz * 0.02 });
        });

        // 3 Iconic Horizontal Portal Cross-Beams connecting twin tower legs!
        [72, 132, 184].forEach(beamY => {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(10, 10, legZ * 2), steelWhiteMat);
          beam.position.set(tx, beamY, 0);
          beam.castShadow = true;
          g.add(beam);

          const accent = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3, legZ * 2 - 8), bridgeRedLedMat);
          accent.position.set(tx, beamY, 0);
          g.add(accent);
        });
      });

      // SWEEPING CATENARY SUSPENSION MAIN CABLES + VERTICAL HANGERS (Both sides!)
      [-legZ, legZ].forEach(czOff => {
        const curvePoints = [
          new THREE.Vector3(-br.w / 2 - 18, deckY + 4, czOff),
          new THREE.Vector3(-towerSpanX, towerH - 2, czOff),
          new THREE.Vector3(-towerSpanX * 0.48, 92, czOff),
          new THREE.Vector3(0, 62, czOff),
          new THREE.Vector3(towerSpanX * 0.48, 92, czOff),
          new THREE.Vector3(towerSpanX, towerH - 2, czOff),
          new THREE.Vector3(br.w / 2 + 18, deckY + 4, czOff)
        ];
        const curve = new THREE.CatmullRomCurve3(curvePoints);
        const cableGeo = new THREE.TubeGeometry(curve, 36, 2.8, 6, false);
        const cableMesh = new THREE.Mesh(cableGeo, cableWhiteLedMat);
        g.add(cableMesh);
        animHandles.disposables.push(cableGeo);

        // Vertical hanger cables from catenary down to deck
        for (let k = -4; k <= 4; k++) {
          const hx = k * 20;
          if (Math.abs(Math.abs(hx) - towerSpanX) < 12) continue;
          // Parabolic height approximation matching curve
          const norm = hx / towerSpanX;
          const topY = 62 + norm * norm * (towerH - 64);
          const hLen = Math.max(8, topY - (deckY + 4));
          const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, hLen, 5), steelWhiteMat);
          hanger.position.set(hx, deckY + 4 + hLen / 2, czOff);
          g.add(hanger);
        }
      });

      // Warm golden bridge deck street lamps
      [-55, 0, 55].forEach(lx => {
        [-legZ + 6, legZ - 6].forEach(lz => {
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.8, 8, 6), warmGlowMat);
          lamp.position.set(lx, deckY + 22, lz);
          g.add(lamp);
        });
      });
    } else {
      // Secondary charming wooden crossing bridges (North & South)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 5, br.h - 10), woodBridgeMat);
      deck.position.set(0, 4.5, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);

      [-1, 1].forEach(zSide => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(br.w, 8, 4.5), woodRailMat);
        rail.position.set(0, 10, zSide * (br.h / 2 - 7));
        g.add(rail);
      });
    }

    parentGroup.add(g);
  });

  // ==================== 3. ICONIC LANDMARK MONUMENTS ====================
  (st.landmarks || []).forEach(lm => {
    if (lm.type === 'trevi') {
      // ---- ROMA TREVI AŞK ÇEŞMESİ (CENTER OF TOWN SQUARE!) ----
      const g = new THREE.Group();
      g.position.set(lm.x, 0, lm.y);

      // Stepped travertine plaza & semicircular baroque wishing basin
      const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(84, 90, 9, 28, 1, false, -Math.PI * 0.5, Math.PI), marbleWarmMat);
      basinOuter.position.set(0, 4.5, -18);
      basinOuter.receiveShadow = true;
      g.add(basinOuter);

      const basinFloor = new THREE.Mesh(new THREE.CircleGeometry(76, 28, 0, Math.PI), treviPoolMat);
      basinFloor.rotation.x = -Math.PI / 2;
      basinFloor.position.set(0, 5.2, -18);
      g.add(basinFloor);

      // Rectangular marble pool front apron
      const frontPool = new THREE.Mesh(new THREE.BoxGeometry(152, 6, 62), marbleWarmMat);
      frontPool.position.set(0, 3, 14);
      frontPool.receiveShadow = true;
      g.add(frontPool);

      const frontWater = new THREE.Mesh(new THREE.PlaneGeometry(140, 52), treviPoolMat);
      frontWater.rotation.x = -Math.PI / 2;
      frontWater.position.set(0, 6.2, 14);
      g.add(frontWater);

      // Glittering golden wishing coins inside the Aşk Çeşmesi pool!
      const coinGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.8, 8);
      animHandles.disposables.push(coinGeo);
      for (let c = 0; c < 14; c++) {
        const coin = new THREE.Mesh(coinGeo, goldAccentMat);
        coin.position.set(((c * 29) % 110) - 55, 6.5, ((c * 17) % 44) - 2);
        g.add(coin);
      }

      // Grand Baroque Marble Backdrop Palace Wall (exact match to server collision x±72, y-58..-22!)
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(144, 78, 34), marbleMat);
      backdrop.position.set(0, 39, -40);
      backdrop.castShadow = true;
      backdrop.receiveShadow = true;
      g.add(backdrop);

      // Central recessed dark arch niche (classic Triumphal Arch of Trevi!)
      const centralArch = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 12, 16), marbleShadeMat);
      centralArch.rotation.x = Math.PI / 2;
      centralArch.position.set(0, 54, -22);
      g.add(centralArch);
      const archBody = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 10), marbleShadeMat);
      archBody.position.set(0, 34, -22);
      g.add(archBody);

      // 4 Tall Corinthian Marble Columns framing the triumphal arch
      [-56, -24, 24, 56].forEach(colX => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 76, 12), marbleMat);
        col.position.set(colX, 38, -20);
        col.castShadow = true;
        g.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(13, 6, 13), goldAccentMat);
        cap.position.set(colX, 76, -20);
        g.add(cap);
      });

      // Ornate Baroque Cornice, Attic Crown & Golden Crest Coat-of-Arms
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(154, 10, 42), marbleWarmMat);
      cornice.position.set(0, 81, -38);
      cornice.castShadow = true;
      g.add(cornice);

      const attic = new THREE.Mesh(new THREE.BoxGeometry(92, 18, 28), marbleMat);
      attic.position.set(0, 94, -40);
      attic.castShadow = true;
      g.add(attic);

      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(10, 1), goldAccentMat);
      crest.position.set(0, 107, -34);
      g.add(crest);

      // Stylized Marble Oceanus Central Statue + Twin Sculpted Travertine Rocks
      const statueBase = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 14, 10), marbleWarmMat);
      statueBase.position.set(0, 24, -18);
      g.add(statueBase);
      const statueTorso = new THREE.Mesh(new THREE.CapsuleGeometry(6.5, 16, 6, 10), marbleMat);
      statueTorso.position.set(0, 42, -18);
      g.add(statueTorso);
      const statueHead = new THREE.Mesh(new THREE.SphereGeometry(5.5, 10, 8), marbleMat);
      statueHead.position.set(0, 56, -18);
      g.add(statueHead);

      // Sculpted travertine boulder reef at base of fountain
      [[-36, 14, -14, 18], [36, 14, -14, 18], [-16, 12, -8, 14], [16, 12, -8, 14], [0, 11, -4, 15]].forEach(([rx, ry, rz, rr]) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), marbleWarmMat);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.position.set(rx, ry, rz);
        g.add(rock);
      });

      // DYNAMIC ANIMATED FLOWING WATERFALLS & ARCHING WATER JETS!
      [-36, 0, 36].forEach((fx, idx) => {
        const fall = new THREE.Mesh(new THREE.BoxGeometry(idx === 1 ? 22 : 14, 22, 6), waterStreamMat);
        fall.position.set(fx, 14, idx === 1 ? -1 : -8);
        fall.rotation.x = 0.35;
        g.add(fall);
        animHandles.treviFalls.push({ mesh: fall, phase: idx * 1.4 });
      });

      // 5 Parabolic 3D Arching Water Streams shooting into the pool!
      const jetConfigs = [
        { sx: 0, sy: 24, sz: -12, ex: 0, ez: 28, h: 36 },
        { sx: -24, sy: 22, sz: -14, ex: -38, ez: 24, h: 30 },
        { sx: 24, sy: 22, sz: -14, ex: 38, ez: 24, h: 30 },
        { sx: -48, sy: 18, sz: -16, ex: -56, ez: 16, h: 24 },
        { sx: 48, sy: 18, sz: -16, ex: 56, ez: 16, h: 24 }
      ];
      jetConfigs.forEach(jc => {
        const jCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(jc.sx, jc.sy, jc.sz),
          new THREE.Vector3((jc.sx + jc.ex) / 2, jc.h, (jc.sz + jc.ez) / 2),
          new THREE.Vector3(jc.ex, 6.5, jc.ez)
        );
        const jGeo = new THREE.TubeGeometry(jCurve, 14, 2.2, 6, false);
        const jMesh = new THREE.Mesh(jGeo, waterStreamMat);
        g.add(jMesh);
        animHandles.disposables.push(jGeo);
      });

      // 18 Continuously Flowing Animated Water Droplets & Splash Mist Balls!
      const dropGeo = new THREE.SphereGeometry(3.2, 7, 6);
      animHandles.disposables.push(dropGeo);
      for (let d = 0; d < 18; d++) {
        const jc = jetConfigs[d % jetConfigs.length];
        const drop = new THREE.Mesh(dropGeo, waterStreamMat);
        g.add(drop);
        animHandles.treviDroplets.push({
          mesh: drop,
          jc,
          phase: (d / 18)
        });
      }

      // 3 Expanding Animated Pool Splash Ripple Rings
      const ripGeo = new THREE.RingGeometry(8, 12, 24);
      const ripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
      animHandles.disposables.push(ripGeo, ripMat);
      [[-38, 22, 0], [0, 26, 0.33], [38, 22, 0.66]].forEach(([rx, rz, ph]) => {
        const rMesh = new THREE.Mesh(ripGeo, ripMat);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.set(rx, 6.6, rz);
        g.add(rMesh);
        animHandles.treviRipples.push({ mesh: rMesh, phase: ph });
      });

      parentGroup.add(g);
    } else if (lm.type === 'eiffel') {
      // ---- EYFEL KULESİ (LEFT / WEST SIDE — WALKABLE UNDER 4 GIANT ARCHES!) ----
      const g = new THREE.Group();
      g.position.set(lm.x, 0, lm.y);

      // Champ de Mars Parisian circular stone plaza
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(155, 36), marbleWarmMat);
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.35;
      plaza.receiveShadow = true;
      g.add(plaza);

      const innerRing = new THREE.Mesh(new THREE.RingGeometry(102, 114, 36), marbleShadeMat);
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.45;
      g.add(innerRing);

      // 4 Corner Stone Foot-Piers (exact match to server colliders ±48!)
      const legCoords = [[-48, -48], [48, -48], [-48, 48], [48, 48]];
      legCoords.forEach(([lx, lz]) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 28), marbleShadeMat);
        pier.position.set(lx, 8, lz);
        pier.castShadow = true;
        pier.receiveShadow = true;
        g.add(pier);

        // Sweeping Lower Iron Lattice Leg rising inward from (lx, 14, lz) to Deck 1 (±26, 78, ±26)
        const startV = new THREE.Vector3(lx, 12, lz);
        const endV = new THREE.Vector3(Math.sign(lx) * 26, 78, Math.sign(lz) * 26);
        const legCurve = new THREE.LineCurve3(startV, endV);
        const legGeo = new THREE.TubeGeometry(legCurve, 6, 7.5, 6, false);
        const legMesh = new THREE.Mesh(legGeo, ironBronzeMat);
        legMesh.castShadow = true;
        g.add(legMesh);
        animHandles.disposables.push(legGeo);

        // Mid Iron Lattice Leg rising from Deck 1 (±26, 78, ±26) to Deck 2 (±13, 148, ±13)
        const midCurve = new THREE.LineCurve3(endV, new THREE.Vector3(Math.sign(lx) * 13, 148, Math.sign(lz) * 13));
        const midGeo = new THREE.TubeGeometry(midCurve, 6, 4.8, 6, false);
        const midMesh = new THREE.Mesh(midGeo, ironBronzeMat);
        midMesh.castShadow = true;
        g.add(midMesh);
        animHandles.disposables.push(midGeo);
      });

      // 4 Iconic Semicircular Decorative Arches between the 4 legs!
      [[0, -39, 0], [0, 39, 0], [-39, 0, Math.PI / 2], [39, 0, Math.PI / 2]].forEach(([ax, az, rotY]) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(29, 3.6, 6, 16, Math.PI), ironDarkMat);
        arch.position.set(ax, 38, az);
        arch.rotation.y = rotY;
        g.add(arch);
      });

      // Observation Deck 1 (y = 78)
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(72, 10, 72), ironDarkMat);
      deck1.position.y = 78;
      deck1.castShadow = true;
      g.add(deck1);
      const deck1Trim = new THREE.Mesh(new THREE.BoxGeometry(76, 3.2, 76), goldAccentMat);
      deck1Trim.position.y = 83;
      g.add(deck1Trim);

      // Observation Deck 2 (y = 148)
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(38, 8, 38), ironDarkMat);
      deck2.position.y = 148;
      deck2.castShadow = true;
      g.add(deck2);
      const deck2Trim = new THREE.Mesh(new THREE.BoxGeometry(41, 2.5, 41), goldAccentMat);
      deck2Trim.position.y = 152;
      g.add(deck2Trim);

      // Tapered Iconic Upper Spire (y = 152..234)
      const upperSpire = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 16, 82, 4), ironBronzeMat);
      upperSpire.rotation.y = Math.PI / 4;
      upperSpire.position.y = 192;
      upperSpire.castShadow = true;
      g.add(upperSpire);

      // Top Viewing Gallery & Antenna Pinnacle
      const topGallery = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 9, 8), ironDarkMat);
      topGallery.position.y = 234;
      g.add(topGallery);

      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.6, 32, 6), steelWhiteMat);
      antenna.position.y = 254;
      g.add(antenna);

      // Glowing Parisian Golden Beacon at the Pinnacle!
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(6.5, 10, 8), warmGlowMat);
      beacon.position.y = 270;
      g.add(beacon);
      animHandles.beaconMesh = beacon;

      // Twinkling warm golden Parisian fairy lights around Deck 1 & Deck 2!
      [[-34, 83, -34], [34, 83, -34], [-34, 83, 34], [34, 83, 34], [-18, 152, -18], [18, 152, 18], [18, 152, -18], [-18, 152, 18]].forEach(([fx, fy, fz], idx) => {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(3.2, 6, 6), warmGlowMat);
        bulb.position.set(fx, fy, fz);
        g.add(bulb);
        animHandles.twinkleLights.push({ mesh: bulb, phase: idx * 0.8 });
      });

      parentGroup.add(g);
    } else if (lm.type === 'pyramid') {
      // ---- BÜYÜK GİZA PİRAMİDİ (SOUTH-WEST DESERT OASIS!) ----
      const g = new THREE.Group();
      g.position.set(lm.x, 0, lm.y);

      // Golden desert sand oasis patch
      const desert = new THREE.Mesh(new THREE.CircleGeometry(185, 32), sandMat);
      desert.rotation.x = -Math.PI / 2;
      desert.position.y = 0.34;
      desert.receiveShadow = true;
      g.add(desert);

      // Main 4-sided Golden Sandstone Pyramid (matches 170x170 collision!)
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(120, 146, 4), pyramidMat);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.y = 73;
      pyr.castShadow = true;
      pyr.receiveShadow = true;
      g.add(pyr);

      // Gleaming Golden Capstone (Pyramidion) at peak!
      const cap = new THREE.Mesh(new THREE.ConeGeometry(24, 30, 4), goldAccentMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 132;
      g.add(cap);

      // Temple entrance portal on south face
      const door = new THREE.Mesh(new THREE.BoxGeometry(24, 26, 12), marbleShadeMat);
      door.position.set(0, 13, 84);
      g.add(door);

      // Cute Oasis Palm Trees framing the desert patch
      const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
      const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, flatShading: true });
      animHandles.disposables.push(palmTrunkMat, palmLeafMat);
      [[-125, -110], [128, -105], [-122, 118], [130, 112]].forEach(([px, pz], idx) => {
        const palm = new THREE.Group();
        palm.position.set(px, 0, pz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(4, 6.5, 58, 7), palmTrunkMat);
        tr.position.y = 29;
        tr.rotation.z = idx % 2 === 0 ? 0.12 : -0.12;
        tr.castShadow = true;
        palm.add(tr);
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2;
          const frond = new THREE.Mesh(new THREE.BoxGeometry(26, 3, 9), palmLeafMat);
          frond.position.set(Math.cos(ang) * 14, 57, Math.sin(ang) * 14);
          frond.rotation.y = -ang;
          frond.rotation.z = -0.35;
          palm.add(frond);
        }
        g.add(palm);
      });

      parentGroup.add(g);
    } else if (lm.type === 'pisa') {
      // ---- PİSA EĞİK KULESİ (NORTH-EAST PLAZA!) ----
      const g = new THREE.Group();
      g.position.set(lm.x, 0, lm.y);

      const piazza = new THREE.Mesh(new THREE.CircleGeometry(110, 28), marbleWarmMat);
      piazza.rotation.x = -Math.PI / 2;
      piazza.position.y = 0.35;
      piazza.receiveShadow = true;
      g.add(piazza);

      // Leaning Pivot tilted ~9.5 degrees!
      const leanPivot = new THREE.Group();
      leanPivot.rotation.z = -0.165;
      g.add(leanPivot);

      // Base podium
      const base = new THREE.Mesh(new THREE.CylinderGeometry(41, 44, 24, 18), marbleMat);
      base.position.y = 12;
      base.castShadow = true;
      leanPivot.add(base);

      // 5 Stacked Italian Marble Colonnade Galleries
      for (let tier = 0; tier < 5; tier++) {
        const y = 34 + tier * 24;
        const gallery = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 17, 18), marbleShadeMat);
        gallery.position.y = y;
        gallery.castShadow = true;
        leanPivot.add(gallery);

        const ring = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 5.5, 18), marbleMat);
        ring.position.y = y + 10;
        leanPivot.add(ring);
      }

      // Top Belfry Chamber & Golden Bell
      const belfry = new THREE.Mesh(new THREE.CylinderGeometry(26, 28, 22, 14), marbleMat);
      belfry.position.y = 162;
      belfry.castShadow = true;
      leanPivot.add(belfry);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 4, 14), goldAccentMat);
      crown.position.y = 175;
      leanPivot.add(crown);

      parentGroup.add(g);
    } else if (lm.type === 'parthenon') {
      // ---- ANTİK PARTHENON TAPINAĞI (NORTH-WEST WALKABLE COLONNADE!) ----
      const g = new THREE.Group();
      g.position.set(lm.x, 0, lm.y);

      // Stepped white marble Acropolis floor (walkable!)
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(204, 3, 142), marbleWarmMat);
      step1.position.y = 1.5;
      step1.receiveShadow = true;
      g.add(step1);

      const step2 = new THREE.Mesh(new THREE.BoxGeometry(188, 3, 126), marbleMat);
      step2.position.y = 3.5;
      step2.receiveShadow = true;
      g.add(step2);

      // 6 Stately Marble Columns matching exact server collision coords (±76, ±46)!
      [[-76, -46], [0, -46], [76, -46], [-76, 46], [0, 46], [76, 46]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11, 76, 12), marbleMat);
        col.position.set(px, 42, pz);
        col.castShadow = true;
        col.receiveShadow = true;
        g.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(24, 6, 24), marbleWarmMat);
        cap.position.set(px, 82, pz);
        g.add(cap);
      });

      // Open-center Classical Entablature Beams (so players fighting inside remain 100% visible!)
      const beamN = new THREE.Mesh(new THREE.BoxGeometry(184, 12, 16), marbleMat);
      beamN.position.set(0, 91, -46);
      const beamS = new THREE.Mesh(new THREE.BoxGeometry(184, 12, 16), marbleMat);
      beamS.position.set(0, 91, 46);
      const beamW = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 108), marbleMat);
      beamW.position.set(-76, 91, 0);
      const beamE = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 108), marbleMat);
      beamE.position.set(76, 91, 0);
      g.add(beamN, beamS, beamW, beamE);

      // Classic Pediment Crest on North & South facades
      [-46, 46].forEach(pz => {
        const ped = new THREE.Mesh(new THREE.ConeGeometry(46, 22, 3), goldAccentMat);
        ped.rotation.y = Math.PI / 6;
        ped.scale.set(2.1, 1, 0.2);
        ped.position.set(0, 107, pz);
        g.add(ped);
      });

      // Glowing Athenian Golden Braziers on corners
      [[-88, -56], [88, -56], [-88, 56], [88, 56]].forEach(([bx, bz], idx) => {
        const flame = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), warmGlowMat);
        flame.position.set(bx, 18, bz);
        g.add(flame);
        animHandles.twinkleLights.push({ mesh: flame, phase: idx * 1.3 });
      });

      parentGroup.add(g);
    }
  });

  return animHandles;
}

export function updateLandmarks3D(animHandles, frameNow, dt) {
  if (!animHandles) return;

  // 1. Animate Bosphorus Strait flowing current streaks
  for (let i = 0; i < animHandles.riverStripes.length; i++) {
    const s = animHandles.riverStripes[i];
    s.mesh.position.z += s.speed * dt;
    if (s.mesh.position.z > s.maxZ) {
      s.mesh.position.z = s.minZ;
    }
  }

  // 2. Animate Trevi Fountain dynamic flowing water jets, cascading falls & pool ripples!
  for (let i = 0; i < animHandles.treviDroplets.length; i++) {
    const d = animHandles.treviDroplets[i];
    const t = (frameNow * 0.0014 + d.phase) % 1;
    const inv = 1 - t;
    const { sx, sy, sz, ex, ez, h } = d.jc;
    const mx = (sx + ex) * 0.5;
    const mz = (sz + ez) * 0.5;
    d.mesh.position.set(
      inv * inv * sx + 2 * inv * t * mx + t * t * ex,
      inv * inv * sy + 2 * inv * t * h + t * t * 6.5,
      inv * inv * sz + 2 * inv * t * mz + t * t * ez
    );
    const sc = 0.65 + Math.sin(t * Math.PI) * 0.65;
    d.mesh.scale.setScalar(sc);
  }

  for (let i = 0; i < animHandles.treviFalls.length; i++) {
    const f = animHandles.treviFalls[i];
    const s = 0.92 + Math.sin(frameNow * 0.012 + f.phase) * 0.1;
    f.mesh.scale.set(1, s, 1);
  }

  for (let i = 0; i < animHandles.treviRipples.length; i++) {
    const r = animHandles.treviRipples[i];
    const t = (frameNow * 0.0009 + r.phase) % 1;
    const sc = 0.6 + t * 2.1;
    r.mesh.scale.set(sc, sc, 1);
  }

  // 3. Twinkling Eiffel fairy lights, Bosphorus bridge LEDs & Athenian braziers
  for (let i = 0; i < animHandles.twinkleLights.length; i++) {
    const tw = animHandles.twinkleLights[i];
    const sc = 0.8 + (Math.sin(frameNow * 0.006 + tw.phase) + 1) * 0.25;
    tw.mesh.scale.setScalar(sc);
  }

  if (animHandles.beaconMesh) {
    const bs = 0.9 + (Math.sin(frameNow * 0.005) + 1) * 0.28;
    animHandles.beaconMesh.scale.setScalar(bs);
  }
}

export function disposeLandmarks3D(animHandles) {
  if (!animHandles?.disposables) return;
  animHandles.disposables.forEach(d => {
    try { d.dispose?.(); } catch {}
  });
  animHandles.disposables.length = 0;
}
