/**
 * Survival (2D Battle Royale & Deathmatch Engine)
 * GameHub 2.0 - Inspired by survev.io & PUBG 2D
 * Massive 4200x4200 Open World Arena with Containers, Buildings, Trees, Rocks, Explosive Barrels & Ponds
 */

export const MAP_SIZE = 4200; // Expanded to a massive 4200 x 4200 px open world!

/**
 * Modular Feature Flags — any feature can be toggled on/off cleanly from Lobby or config!
 */
export const DEFAULT_SURVIVAL_FEATURES = {
  scooters: true,         // A: Elektrikli 3D Scooterlar
  randomZone: true,       // B: Rastgele Noktaya Daralan Dinamik Alan
  biomesAndRoads: true,   // 1: Temalı Bölgeler (Kasaba, Liman, Kamp) & Yollar
  jumpPads: true,         // 2: Zıplama Pedleri (Jump Pads)
  airdrops: true,         // 4: Paraşütle Düşen Airdrop (AWM + RPG + Seviye 3)
  tacticalGrenades: true, // 5: Sis Bombası + Şok/İtme Bombası
  aiBots: true,           // 6: Akıllı AI Botlar
  bombardment: true,      // 7: Bombardıman Bölgesi Etkinlikleri
  audioAndEmotes: true,   // 8: Web Audio SFX + Tepkiler (Emote) & Şapkalar
  landmarks: true         // Dünya İkonları: Boğaz Köprüsü, Trevi Çeşmesi, Eyfel, Piramit, Pisa, Parthenon
};

export const SURVIVAL_THEMES = {
  forest: {
    id: 'forest',
    name: 'Taktik Orman',
    icon: '🌲',
    subtitle: 'Çam ormanları, toprak yollar & askeri cephe',
    bgClass: 'from-lime-700 via-emerald-800 to-stone-700'
  },
  desert: {
    id: 'desert',
    name: 'Çöl Fırtınası',
    icon: '🏜️',
    subtitle: 'Kızgın kum tepeleri, kaktüsler & paslı konteynerler',
    bgClass: 'from-amber-500 via-orange-600 to-amber-800'
  },
  arctic: {
    id: 'arctic',
    name: 'Buzul Üssü',
    icon: '❄️',
    subtitle: 'Karlı çamlar, buz fırtınası & arktik karakol',
    bgClass: 'from-sky-300 via-cyan-400 to-slate-600'
  },
  tropical: {
    id: 'tropical',
    name: 'Tropikal Ada',
    icon: '🏝️',
    subtitle: 'Klasik güneşli yeşil ada & turkuaz sahil',
    bgClass: 'from-emerald-400 via-teal-400 to-sky-400'
  }
};

export const SURVIVAL_THEME_IDS = Object.keys(SURVIVAL_THEMES);

export const SURVIVAL_HATS = {
  none: { id: 'none', name: 'Standart', icon: '🧢' },
  pirate: { id: 'pirate', name: 'Korsan', icon: '🏴‍☠️' },
  astronaut: { id: 'astronaut', name: 'Astronot', icon: '🚀' },
  ninja: { id: 'ninja', name: 'Ninja', icon: '🥷' },
  chef: { id: 'chef', name: 'Şef', icon: '👨‍🍳' },
  crown: { id: 'crown', name: 'Kral', icon: '👑' }
};

export const SURVIVAL_EMOTES = [
  { id: 'wave', icon: '👋', label: 'Selam!' },
  { id: 'fire', icon: '🔥', label: 'Gel Kapışalım!' },
  { id: 'laugh', icon: '😂', label: 'Haha!' },
  { id: 'gg', icon: '🏆', label: 'GG!' }
];

export const BOT_DIFFICULTY_PROFILES = {
  easy: {
    id: 'easy',
    label: 'Düşük',
    badge: '🟢',
    thinkMinMs: 420,
    thinkMaxMs: 620,
    aggroRange: 390,
    shootRange: 365,
    aimJitter: 0.42,
    leadFactor: 0,
    speedFactor: 0.82,
    healThreshold: 36,
    lootRangeUnarmed: 340,
    lootRangeArmed: 110,
    shootChance: 0.65,
    strafeEnabled: false,
    useScooters: false,
    huntAirdrops: false,
    throwGrenades: false,
    dodgeHazards: false
  },
  medium: {
    id: 'medium',
    label: 'Orta',
    badge: '🟡',
    thinkMinMs: 220,
    thinkMaxMs: 340,
    aggroRange: 560,
    shootRange: 520,
    aimJitter: 0.16,
    leadFactor: 0.35,
    speedFactor: 0.95,
    healThreshold: 60,
    lootRangeUnarmed: 430,
    lootRangeArmed: 190,
    shootChance: 0.90,
    strafeEnabled: true,
    useScooters: true,
    huntAirdrops: false,
    throwGrenades: false,
    dodgeHazards: false
  },
  hard: {
    id: 'hard',
    label: 'İyi',
    badge: '🔴',
    thinkMinMs: 115,
    thinkMaxMs: 185,
    aggroRange: 740,
    shootRange: 690,
    aimJitter: 0.05,
    leadFactor: 0.82,
    speedFactor: 1.0,
    healThreshold: 74,
    lootRangeUnarmed: 560,
    lootRangeArmed: 290,
    shootChance: 1.0,
    strafeEnabled: true,
    useScooters: true,
    huntAirdrops: true,
    throwGrenades: true,
    dodgeHazards: true
  }
};

export function normalizeBotMix(botCount, rawMix = null) {
  const total = Math.max(0, Math.min(10, Math.round(Number(botCount ?? 5) || 0)));
  if (total === 0) return { easy: 0, medium: 0, hard: 0 };

  if (rawMix && typeof rawMix === 'object') {
    const e = Math.max(0, Math.round(Number(rawMix.easy) || 0));
    const m = Math.max(0, Math.round(Number(rawMix.medium) || 0));
    const h = Math.max(0, Math.round(Number(rawMix.hard) || 0));
    const sum = e + m + h;
    if (sum === total) {
      return { easy: e, medium: m, hard: h };
    }
    if (sum > 0) {
      let ne = Math.floor((e / sum) * total);
      let nh = Math.floor((h / sum) * total);
      let nm = total - ne - nh;
      if (nm < 0) {
        nm = 0;
        ne = Math.min(total, ne);
        nh = total - ne;
      }
      return { easy: ne, medium: nm, hard: nh };
    }
  }

  if (total === 5) return { easy: 2, medium: 2, hard: 1 };
  if (total === 10) return { easy: 3, medium: 4, hard: 3 };
  const easy = Math.floor(total * 0.35);
  const hard = Math.floor(total * 0.25);
  return { easy, medium: total - easy - hard, hard };
}

const BOT_PROFILES = [
  { name: 'Bot Tilki', avatar: '🦊', hat: 'ninja' },
  { name: 'Bot Panda', avatar: '🐼', hat: 'chef' },
  { name: 'Bot Kaplan', avatar: '🐯', hat: 'pirate' },
  { name: 'Bot Baykuş', avatar: '🦉', hat: 'astronaut' },
  { name: 'Bot Kurt', avatar: '🐺', hat: 'none' },
  { name: 'Bot Ayı', avatar: '🐻', hat: 'crown' },
  { name: 'Bot Kartal', avatar: '🦅', hat: 'pirate' },
  { name: 'Bot Aslan', avatar: '🦁', hat: 'crown' },
  { name: 'Bot Kedi', avatar: '🐱', hat: 'chef' },
  { name: 'Bot Penguen', avatar: '🐧', hat: 'astronaut' }
];

export const WEAPONS = {
  fists: {
    id: 'fists',
    name: 'Yumruk',
    icon: '👊',
    damage: 24,
    fireDelay: 250, // ms
    bulletSpeed: 0,
    range: 50,
    magSize: Infinity,
    reloadTime: 0,
    isMelee: true,
    bulletCount: 1,
    spread: 0,
    ammoType: null,
    length: 12
  },
  m9: {
    id: 'm9',
    name: 'M9 Tabanca',
    icon: '🔫',
    damage: 16, // Hafif tabanca hasarı
    fireDelay: 150, // Seri yarı-otomatik
    bulletSpeed: 21,
    range: 560, // Kısa menzil
    magSize: 15,
    reloadTime: 2800, // 2.8 saniye şarjör doldurma
    isMelee: false,
    bulletCount: 1,
    spread: 0.07,
    ammoType: '9mm',
    color: '#fbbf24',
    length: 22
  },
  m870: {
    id: 'm870',
    name: 'M870 Pompalı',
    icon: '💥',
    damage: 14, // 8 saçma * 14 = 112 yakın mesafe ölümcül burst!
    fireDelay: 850, // Yavaş pompa kurma
    bulletSpeed: 20,
    range: 420, // En kısa menzil, geniş saçılma
    magSize: 5,
    reloadTime: 3200, // 3.2 saniye
    isMelee: false,
    bulletCount: 8,
    spread: 0.28,
    ammoType: '12g',
    color: '#f97316',
    length: 34
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    icon: '⚡',
    damage: 34, // Ağır 7.62 vuruş gücü (Zırhsıza 3 vuruşta ölüm!)
    fireDelay: 140, // Güçlü ama kontrollü seri atış
    bulletSpeed: 27,
    range: 1150, // Orta-uzun menzil
    magSize: 30,
    reloadTime: 3000, // 3.0 saniye
    isMelee: false,
    bulletCount: 1,
    spread: 0.085,
    ammoType: '762',
    color: '#ef4444',
    length: 38
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    icon: '🎯',
    damage: 23, // Dengeli 5.56 hasarı
    fireDelay: 95, // Hızlı seri atış
    bulletSpeed: 31, // Çok hızlı mermi
    range: 1250, // Uzun menzil
    magSize: 30,
    reloadTime: 2800, // 2.8 saniye
    isMelee: false,
    bulletCount: 1,
    spread: 0.035, // Lazer gibi nokta isabet
    ammoType: '556',
    color: '#3b82f6',
    length: 36
  },
  mosin: {
    id: 'mosin',
    name: 'Mosin Keskin Nişancı',
    icon: '🔭',
    damage: 95, // Devasa tek atış hasarı (Neredeyse tekte indiren bolt-action)
    fireDelay: 1400, // Yavaş kurma
    bulletSpeed: 52, // Işık hızında mermi
    range: 2800, // Ekranın tamamını ve dürbün mesafesini kapsayan maksimum menzil
    magSize: 5,
    reloadTime: 3400, // 3.4 saniye
    isMelee: false,
    bulletCount: 1,
    spread: 0.003, // Kusursuz keskin nişancı isabeti
    ammoType: '762',
    color: '#a855f7',
    length: 46
  },
  mp5: {
    id: 'mp5',
    name: 'MP5 Hafif Makineli',
    icon: '🔥',
    damage: 14, // Düşük tek mermi hasarı
    fireDelay: 75, // Çok seri otomatik (saniyede 13 mermi!)
    bulletSpeed: 23,
    range: 680, // Kısa-orta menzil
    magSize: 30,
    reloadTime: 2900, // 2.9 saniye
    isMelee: false,
    bulletCount: 1,
    spread: 0.12,
    ammoType: '9mm',
    color: '#10b981',
    length: 28
  },
  awm: {
    id: 'awm',
    name: 'AWM (Efsanevi)',
    icon: '🎯',
    damage: 112, // Airdrop efsanevi keskin nişancı
    fireDelay: 1250,
    bulletSpeed: 58,
    range: 3100,
    magSize: 5,
    reloadTime: 2600,
    isMelee: false,
    bulletCount: 1,
    spread: 0.002,
    ammoType: '762',
    color: '#facc15',
    length: 48,
    isAirdrop: true
  },
  rpg: {
    id: 'rpg',
    name: 'Mini Roketatar',
    icon: '🚀',
    damage: 105, // Patlamalı alan hasarı
    fireDelay: 1600,
    bulletSpeed: 24,
    range: 1250,
    magSize: 2,
    reloadTime: 2700,
    isMelee: false,
    isExplosive: true,
    blastRadius: 145,
    bulletCount: 1,
    spread: 0.014,
    ammoType: '762',
    color: '#fb923c',
    length: 40,
    isAirdrop: true
  },
  grenade: {
    id: 'grenade',
    name: 'El Bombası',
    icon: '💣',
    damage: 135,
    fireDelay: 800,
    bulletSpeed: 0,
    range: 650,
    magSize: Infinity,
    reloadTime: 0,
    isMelee: false,
    isGrenade: true,
    bulletCount: 1,
    spread: 0,
    ammoType: 'grenade',
    length: 14
  }
};

export const SCOPES = {
  '1x': { id: '1x', name: '1x Görüş', zoom: 1.65, fov: 900 },
  '2x': { id: '2x', name: '2x Dürbün', zoom: 1.35, fov: 1350 },
  '4x': { id: '4x', name: '4x Dürbün', zoom: 1.05, fov: 1950 },
  '8x': { id: '8x', name: '8x Dürbün', zoom: 0.80, fov: 2900 }
};

export const ARMORS = {
  1: { level: 1, name: 'Seviye 1 Yelek', reduction: 0.25, maxVest: 50, bonusVest: 50, icon: '🦺' },
  2: { level: 2, name: 'Seviye 2 Yelek', reduction: 0.35, maxVest: 75, bonusVest: 75, icon: '🦺' },
  3: { level: 3, name: 'Seviye 3 Yelek (Nadir)', reduction: 0.45, maxVest: 100, bonusVest: 100, icon: '🛡️' }
};

export const HELMETS = {
  1: { level: 1, name: 'Seviye 1 Kask', bonusHp: 20, reduction: 0.15, icon: '🪖' },
  2: { level: 2, name: 'Seviye 2 Kask', bonusHp: 35, reduction: 0.25, icon: '🪖' },
  3: { level: 3, name: 'Seviye 3 Kask (Nadir)', bonusHp: 50, reduction: 0.35, icon: '⛑️' }
};

function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Slide-and-push circle out of rectangle obstacle so player NEVER gets stuck!
 */
function resolveCircleRectCollision(p, rx, ry, rw, rh) {
  const nearestX = Math.max(rx, Math.min(p.x, rx + rw));
  const nearestY = Math.max(ry, Math.min(p.y, ry + rh));
  const distX = p.x - nearestX;
  const distY = p.y - nearestY;
  const distSq = distX * distX + distY * distY;

  if (distSq < p.radius * p.radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.001) {
      const overlap = p.radius - dist;
      p.x += (distX / dist) * overlap;
      p.y += (distY / dist) * overlap;
    } else {
      // Circle center inside rect: push along shortest edge
      const leftDist = Math.abs(p.x - rx);
      const rightDist = Math.abs(p.x - (rx + rw));
      const topDist = Math.abs(p.y - ry);
      const bottomDist = Math.abs(p.y - (ry + rh));
      const minD = Math.min(leftDist, rightDist, topDist, bottomDist);
      if (minD === leftDist) p.x = rx - p.radius - 0.5;
      else if (minD === rightDist) p.x = rx + rw + p.radius + 0.5;
      else if (minD === topDist) p.y = ry - p.radius - 0.5;
      else p.y = ry + rh + p.radius + 0.5;
    }
    return true;
  }
  return false;
}

/**
 * Circle to circle pushout
 */
function resolveCircleCircleCollision(p, cx, cy, cRadius) {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const minDist = p.radius + cRadius;
  const distSq = dx * dx + dy * dy;

  if (distSq < minDist * minDist) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = minDist - dist;
    p.x += (dx / dist) * overlap;
    p.y += (dy / dist) * overlap;
    return true;
  }
  return false;
}

export class SurvivalSession {
  constructor(roomCode, playersList, config = {}) {
    this.roomCode = roomCode;
    this.sessionId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    this.variant = config.variant || 'survival';
    this.mode = config.mode || 'battle_royale';
    this.matchDuration = config.matchDuration || 180;
    this.themeId = SURVIVAL_THEMES[config.themeId] ? config.themeId : 'forest';
    this.phase = (this.variant === 'survival3d' && !config.skipThemeSelect) ? 'theme_select' : 'playing';
    this.rouletteTargetTheme = null;
    this.rouletteStartedAt = 0;
    this.rouletteDuration = 2600;
    this.rouletteAutoStart = false;
    this.startTime = Date.now();
    this.lastTickTime = this.startTime;
    this.tickCount = 0;
    this.endTime = this.mode === 'deathmatch' ? this.startTime + this.matchDuration * 1000 : null;
    this.isGameOver = false;
    this.victoryPhase = null; // 4.8s post-win celebration window before Game Over UI appears
    this.eliminationCounter = 0;
    this.leaderboard = [];

    // Modular feature flags (all toggleable per room/lobby!)
    this.features = {
      ...DEFAULT_SURVIVAL_FEATURES,
      ...(config.features || {})
    };
    this.botCount = this.features.aiBots
      ? Math.max(0, Math.min(10, Number(config.botCount ?? (this.variant === 'survival3d' ? 5 : 0))))
      : 0;
    this.botMix = normalizeBotMix(this.botCount, config.botMix);

    this.mapSize = MAP_SIZE;

    // Dirty flags for delta/versioned network sync (95% bandwidth reduction!)
    this.cratesDirty = true;
    this.barrelsDirty = true;
    this.lootDirty = true;

    // Red Zone (Alan Modu) — supports random off-center targets when features.randomZone is true!
    const initRadius = MAP_SIZE * 0.62;
    const firstTargetRadius = Math.round(initRadius * 0.64);
    const firstTarget = this.pickRandomZoneTarget(MAP_SIZE / 2, MAP_SIZE / 2, initRadius, firstTargetRadius);
    this.zone = {
      x: MAP_SIZE / 2,
      y: MAP_SIZE / 2,
      startX: MAP_SIZE / 2,
      startY: MAP_SIZE / 2,
      targetX: firstTarget.x,
      targetY: firstTarget.y,
      currentRadius: initRadius,
      startRadius: initRadius,
      targetRadius: firstTargetRadius,
      phase: 0,
      isShrinking: false,
      shrinkStartTime: 0,
      shrinkDuration: 18000,
      nextPhaseTime: this.startTime + 18000,
      damagePerSecond: 3
    };

    // Environmental Objects
    this.obstacles = []; // Rectangles (walls, buildings, crates, containers)
    this.circularObstacles = []; // Circles (rocks, trees, barrels)
    this.houseRects = []; // Roofed house areas (protects against bombardment!)
    this.bushes = [];
    this.ponds = [];
    this.biomes = [];
    this.roads = [];
    this.jumpPads = [];
    this.landmarks = [];
    this.rivers = [];
    this.bridges = [];
    this.scooters = [];
    this.airdrops = [];
    this.smokeClouds = [];
    this.bombardment = null;
    this.nextAirdropTime = this.startTime + 17000;
    this.nextBombardmentTime = this.startTime + 26000;
    this.loot = [];
    this.bullets = [];
    this.thrownGrenades = []; // Active flying/cooking grenades (frag, smoke, impulse)
    this.explosions = [];

    // Moving Atmospheric Fog & Stealth Clouds
    this.clouds = [
      { id: 1, x: 800, y: 1200, radius: 250, vx: 0.35, vy: 0.12, opacity: 0.88 },
      { id: 2, x: 1900, y: 600, radius: 290, vx: 0.42, vy: 0.15, opacity: 0.92 },
      { id: 3, x: 3100, y: 1400, radius: 270, vx: 0.38, vy: 0.10, opacity: 0.85 },
      { id: 4, x: 1200, y: 2600, radius: 310, vx: 0.45, vy: 0.18, opacity: 0.90 },
      { id: 5, x: 2600, y: 2400, radius: 280, vx: 0.36, vy: 0.14, opacity: 0.87 },
      { id: 6, x: 3500, y: 3200, radius: 300, vx: 0.40, vy: 0.12, opacity: 0.91 },
      { id: 7, x: 600, y: 3400, radius: 260, vx: 0.33, vy: 0.16, opacity: 0.86 },
      { id: 8, x: 2200, y: 3600, radius: 290, vx: 0.44, vy: 0.11, opacity: 0.89 },
      { id: 9, x: 1500, y: 1800, radius: 270, vx: 0.39, vy: 0.13, opacity: 0.88 },
      { id: 10, x: 2800, y: 900, radius: 320, vx: 0.41, vy: 0.15, opacity: 0.93 },
      { id: 11, x: 500, y: 600, radius: 280, vx: 0.37, vy: 0.12, opacity: 0.87 },
      { id: 12, x: 3700, y: 1900, radius: 300, vx: 0.43, vy: 0.14, opacity: 0.90 }
    ];

    // Build rich diverse world map
    this.initMap();

    // Players setup (Human players + Optional Smart AI Bots!)
    this.players = {};
    const playerArray = Array.from(playersList);
    const totalEntrants = playerArray.length + this.botCount;

    const createEntrant = (p, idx, isBot = false) => {
      const spawn = this.getSpawnPosition(idx, totalEntrants);
      const botDiff = isBot ? (p.botDifficulty || 'medium') : null;
      const dropIn = this.variant === 'survival3d';
      this.players[p.id] = {
        id: p.id,
        name: p.name || `Oyuncu ${idx + 1}`,
        avatar: p.avatar || '🎖️',
        hat: p.survivalHat || p.hat || 'none',
        isBot,
        botDifficulty: botDiff,
        x: spawn.x,
        y: spawn.y,
        z: dropIn ? 520 : 0,
        isParachuting: dropIn,
        parachuteStartTime: this.startTime,
        parachuteDuration: 3200,
        parachuteStartHeight: 520,
        radius: 20,
        angle: 0,
        hp: 100,
        maxHp: 100,
        vest: 0,
        vestLevel: 0,
        helmetLevel: 0,
        boost: 0,
        weapons: {
          primary: null,
          secondary: null,
          melee: { ...WEAPONS.fists }
        },
        activeSlot: 'melee',
        grenades: 2,
        smokeGrenades: this.features.tacticalGrenades ? 1 : 0,
        impulseGrenades: this.features.tacticalGrenades ? 1 : 0,
        scope: '1x',
        ammo: {
          '9mm': 0,
          '12g': 0,
          '762': 0,
          '556': 0
        },
        heals: {
          bandage: 0,
          medkit: 0,
          soda: 0
        },
        kills: 0,
        damageDealt: 0,
        isAlive: true,
        eliminationOrder: 0,
        lastShootTime: 0,
        lastMeleePunchHand: 1,
        isPunching: false,
        invulnerableUntil: this.startTime + (dropIn ? 4800 : 3000),
        respawnAt: null,
        movement: { x: 0, y: 0 },
        isShooting: false,
        isBoosting: false,
        scooterId: null,
        airborne: null,
        jumpPadCooldownUntil: 0,
        knockVx: 0,
        knockVy: 0,
        activeEmote: null,
        healingItem: null,
        healingUntil: 0,
        inCloud: false,
        botAi: isBot ? {
          difficulty: botDiff || 'medium',
          nextThinkAt: this.startTime + 400 + Math.random() * 600,
          roamX: 600 + Math.random() * (MAP_SIZE - 1200),
          roamY: 600 + Math.random() * (MAP_SIZE - 1200),
          strafeDir: Math.random() < 0.5 ? 1 : -1,
          nextStrafeFlipAt: this.startTime + 2000 + Math.random() * 2000,
          lastGrenadeAt: 0,
          stuckCheckAt: this.startTime + 1500,
          lastCheckX: spawn.x,
          lastCheckY: spawn.y
        } : null
      };
    };

    playerArray.forEach((p, idx) => createEntrant(p, idx, false));

    if (this.botCount > 0) {
      const shuffledBots = [...BOT_PROFILES].sort(() => Math.random() - 0.5);
      // Build exact difficulty tier list matching botMix ({ easy, medium, hard })
      const tierQueue = [];
      for (let i = 0; i < (this.botMix.easy || 0); i++) tierQueue.push('easy');
      for (let i = 0; i < (this.botMix.medium || 0); i++) tierQueue.push('medium');
      for (let i = 0; i < (this.botMix.hard || 0); i++) tierQueue.push('hard');
      while (tierQueue.length < this.botCount) tierQueue.push('medium');

      for (let b = 0; b < this.botCount; b++) {
        const bp = shuffledBots[b % shuffledBots.length];
        const diffKey = tierQueue[b] || 'medium';
        const diffMeta = BOT_DIFFICULTY_PROFILES[diffKey] || BOT_DIFFICULTY_PROFILES.medium;
        createEntrant({
          id: `bot_${b + 1}_${this.sessionId.slice(0, 4)}`,
          name: `${bp.name} (${diffMeta.label})`,
          avatar: bp.avatar,
          hat: bp.hat,
          botDifficulty: diffKey
        }, playerArray.length + b, true);
      }
    }
  }

  pickRandomZoneTarget(curX, curY, curR, nextR) {
    if (!this.features || !this.features.randomZone) {
      return { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
    }
    const maxOffset = Math.max(0, (curR - nextR) * 0.72);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * maxOffset;
    const margin = Math.max(380, Math.min(950, nextR * 0.55));
    const tx = Math.max(margin, Math.min(MAP_SIZE - margin, curX + Math.cos(angle) * dist));
    const ty = Math.max(margin, Math.min(MAP_SIZE - margin, curY + Math.sin(angle) * dist));
    return { x: Math.round(tx), y: Math.round(ty) };
  }

  getSpawnPosition(idx, total) {
    const S = MAP_SIZE;
    // 8 distinct non-overlapping geographic sectors across 4200x4200 map
    const sectors = [
      { name: 'Kuzeybatı', minX: 550, maxX: 1450, minY: 550, maxY: 1450 },
      { name: 'Kuzey',     minX: 1800, maxX: 2400, minY: 550, maxY: 1100 },
      { name: 'Kuzeydoğu', minX: 2750, maxX: 3650, minY: 550, maxY: 1450 },
      { name: 'Doğu',      minX: 3100, maxX: 3650, minY: 1800, maxY: 2400 },
      { name: 'Güneydoğu', minX: 2750, maxX: 3650, minY: 2750, maxY: 3650 },
      { name: 'Güney',     minX: 1800, maxX: 2400, minY: 3100, maxY: 3650 },
      { name: 'Güneybatı', minX: 550, maxX: 1450, minY: 2750, maxY: 3650 },
      { name: 'Batı',      minX: 550, maxX: 1100, minY: 1800, maxY: 2400 }
    ];

    if (!this.shuffledSectors) {
      this.shuffledSectors = [...sectors].sort(() => Math.random() - 0.5);
    }

    const assignedSector = this.shuffledSectors[idx % this.shuffledSectors.length];

    // Try up to 60 candidates inside this player's assigned sector
    for (let attempt = 0; attempt < 60; attempt++) {
      const candX = assignedSector.minX + Math.random() * (assignedSector.maxX - assignedSector.minX);
      const candY = assignedSector.minY + Math.random() * (assignedSector.maxY - assignedSector.minY);

      // Check distance to ALL other already-spawned players (MINIMUM 750px distance - NEVER DIPDIPE!)
      let tooClose = false;
      if (this.players) {
        for (const existingPlayer of Object.values(this.players)) {
          if (existingPlayer && existingPlayer.x && existingPlayer.y) {
            if (distance(candX, candY, existingPlayer.x, existingPlayer.y) < 750) {
              tooClose = true;
              break;
            }
          }
        }
      }
      if (tooClose) continue;

      // Check collision with obstacles (houses, walls, containers, crates)
      let collides = false;
      const safeBuffer = 50;
      if (Array.isArray(this.obstacles)) {
        for (const ob of this.obstacles) {
          if (
            candX >= ob.x - safeBuffer &&
            candX <= ob.x + ob.w + safeBuffer &&
            candY >= ob.y - safeBuffer &&
            candY <= ob.y + ob.h + safeBuffer
          ) {
            collides = true;
            break;
          }
        }
      }
      if (collides) continue;

      // Check circular obstacles (trees, rocks, barrels)
      if (Array.isArray(this.circularObstacles)) {
        for (const cob of this.circularObstacles) {
          if (distance(candX, candY, cob.x, cob.y) < cob.radius + safeBuffer) {
            collides = true;
            break;
          }
        }
      }
      if (collides) continue;

      // Check water ponds & Bosphorus Strait (don't spawn in water)
      if (Array.isArray(this.ponds)) {
        for (const pond of this.ponds) {
          if (distance(candX, candY, pond.x, pond.y) < pond.radius + 35) {
            collides = true;
            break;
          }
        }
      }
      if (!collides && Array.isArray(this.rivers)) {
        for (const rv of this.rivers) {
          if (candX >= rv.x - 45 && candX <= rv.x + rv.w + 45 && candY >= rv.y && candY <= rv.y + rv.h) {
            collides = true;
            break;
          }
        }
      }
      if (collides) continue;

      return { x: candX, y: candY };
    }

    // High quality sector centers that are open clearings
    return {
      x: (assignedSector.minX + assignedSector.maxX) / 2 + (Math.random() * 80 - 40),
      y: (assignedSector.minY + assignedSector.maxY) / 2 + (Math.random() * 80 - 40)
    };
  }

  initMap() {
    const S = MAP_SIZE;

    // 1. Boundary Perimeter Walls
    const borderThick = 40;
    this.obstacles.push(
      { id: 'wall_top', type: 'wall', x: 0, y: -borderThick, w: S, h: borderThick, hp: Infinity },
      { id: 'wall_bottom', type: 'wall', x: 0, y: S, w: S, h: borderThick, hp: Infinity },
      { id: 'wall_left', type: 'wall', x: -borderThick, y: 0, w: borderThick, h: S, hp: Infinity },
      { id: 'wall_right', type: 'wall', x: S, y: 0, w: borderThick, h: S, hp: Infinity }
    );

    // 2. Concrete Bunker Compounds & Brick Houses with Doorways
    const reservedZones = [];
    const buildHouseWithDoor = (id, x, y, size = 220) => {
      const wallT = 16;
      const doorW = 72; // Generous doorway so players glide through effortlessly
      // Top wall
      this.obstacles.push({ id: `${id}_top`, type: 'stone', x, y, w: size, h: wallT, hp: Infinity });
      // Left wall
      this.obstacles.push({ id: `${id}_left`, type: 'stone', x, y, w: wallT, h: size, hp: Infinity });
      // Right wall
      this.obstacles.push({ id: `${id}_right`, type: 'stone', x: x + size - wallT, y, w: wallT, h: size, hp: Infinity });
      // Bottom wall split by doorway
      const remainingW = (size - doorW) / 2;
      this.obstacles.push({ id: `${id}_bot1`, type: 'stone', x, y: y + size - wallT, w: remainingW, h: wallT, hp: Infinity });
      this.obstacles.push({ id: `${id}_bot2`, type: 'stone', x: x + remainingW + doorW, y: y + size - wallT, w: remainingW, h: wallT, hp: Infinity });

      // Reserve house interior + doorway entrance clearance so random rocks/trees/crates never trap players!
      reservedZones.push({ x: x - 65, y: y - 65, w: size + 130, h: size + 170 });
      this.houseRects.push({ x, y, w: size, h: size });

      // Inside house crate loot
      this.obstacles.push({
        id: `${id}_crate`,
        type: 'crate',
        x: x + size / 2 - 25,
        y: y + size / 2 - 25,
        w: 50,
        h: 50,
        hp: 60,
        maxHp: 60
      });
    };

    // Place 6 distinct military/residential compounds across the map
    buildHouseWithDoor('house_nw', 800, 800, 240);
    buildHouseWithDoor('house_ne', 3100, 800, 240);
    buildHouseWithDoor('house_sw', 800, 3100, 240);
    buildHouseWithDoor('house_se', 3100, 3100, 240);
    buildHouseWithDoor('house_mid_north', 2000, 950, 260);
    buildHouseWithDoor('house_mid_south', 2000, 3000, 260);

    // Center Bunker (Spaced around Piazza di Trevi so Trevi Fountain shines right in the center!)
    const cX = S / 2;
    const cY = S / 2;
    const bOff = this.features.landmarks ? 215 : 180;
    this.obstacles.push(
      { id: 'bunker_nw', type: 'stone', x: cX - bOff, y: cY - bOff, w: 86, h: 86, hp: Infinity },
      { id: 'bunker_ne', type: 'stone', x: cX + bOff - 86, y: cY - bOff, w: 86, h: 86, hp: Infinity },
      { id: 'bunker_sw', type: 'stone', x: cX - bOff, y: cY + bOff - 86, w: 86, h: 86, hp: Infinity },
      { id: 'bunker_se', type: 'stone', x: cX + bOff - 86, y: cY + bOff - 86, w: 86, h: 86, hp: Infinity }
    );
    reservedZones.push({ x: cX - bOff - 40, y: cY - bOff - 40, w: (bOff + 40) * 2, h: (bOff + 40) * 2 });

    // Iconic World Landmarks & Istanbul Bosphorus Strait (Modular Feature: landmarks)
    if (this.features.landmarks) {
      // 1. İstanbul Boğazı (East North-South Strait) + Boğaz Köprüsü + 2 Wooden Crossings
      this.rivers.push({ id: 'bosphorus_strait', name: 'İstanbul Boğazı', x: 3480, y: 0, w: 180, h: S });
      this.bridges.push(
        { id: 'bridge_bosphorus', name: 'İstanbul Boğaz Köprüsü', style: 'bosphorus', x: 3435, y: 2022, w: 270, h: 156 },
        { id: 'bridge_north', name: 'Kuzey Köprüsü', style: 'wood', x: 3455, y: 1072, w: 230, h: 94 },
        { id: 'bridge_south', name: 'Güney Köprüsü', style: 'wood', x: 3455, y: 2942, w: 230, h: 94 }
      );
      reservedZones.push({ x: 3400, y: 0, w: 340, h: S });

      // 2. Roma Trevi Aşk Çeşmesi (Dead Center of Town Square)
      this.landmarks.push({ id: 'trevi_fountain', type: 'trevi', name: 'Roma Trevi Aşk Çeşmesi', x: cX, y: cY });
      this.obstacles.push({ id: 'landmark_trevi_wall', type: 'landmark_solid', x: cX - 72, y: cY - 58, w: 144, h: 36, hp: Infinity });

      // 3. Eyfel Kulesi (Left / West Plaza — walkable under its 4 giant arched legs!)
      const efX = 580;
      const efY = 2100;
      this.landmarks.push({ id: 'eiffel_tower', type: 'eiffel', name: 'Eyfel Kulesi', x: efX, y: efY });
      [[-62, -62], [34, -62], [-62, 34], [34, 34]].forEach(([dx, dy], idx) => {
        this.obstacles.push({ id: `landmark_eiffel_leg_${idx}`, type: 'landmark_solid', x: efX + dx, y: efY + dy, w: 28, h: 28, hp: Infinity });
      });
      reservedZones.push({ x: efX - 185, y: efY - 185, w: 370, h: 370 });

      // 4. Antik Parthenon Tapınağı (North-West Open Marble Colonnade — walkable between pillars!)
      const paX = 1480;
      const paY = 620;
      this.landmarks.push({ id: 'parthenon', type: 'parthenon', name: 'Antik Parthenon', x: paX, y: paY });
      [[-76, -46], [0, -46], [76, -46], [-76, 46], [0, 46], [76, 46]].forEach(([dx, dy], idx) => {
        this.circularObstacles.push({ id: `landmark_parthenon_col_${idx}`, type: 'landmark_circle', x: paX + dx, y: paY + dy, radius: 11, hp: Infinity });
      });
      reservedZones.push({ x: paX - 150, y: paY - 130, w: 300, h: 260 });

      // 5. Pisa Eğik Kulesi (North-East Plaza)
      const piX = 2680;
      const piY = 620;
      this.landmarks.push({ id: 'pisa_tower', type: 'pisa', name: 'Pisa Eğik Kulesi', x: piX, y: piY });
      this.circularObstacles.push({ id: 'landmark_pisa_base', type: 'landmark_circle', x: piX, y: piY, radius: 44, hp: Infinity });
      reservedZones.push({ x: piX - 140, y: piY - 140, w: 280, h: 280 });

      // 6. Büyük Giza Piramidi (South-West Desert Oasis)
      const pyX = 1480;
      const pyY = 3480;
      this.landmarks.push({ id: 'giza_pyramid', type: 'pyramid', name: 'Büyük Giza Piramidi', x: pyX, y: pyY });
      this.obstacles.push({ id: 'landmark_pyramid_base', type: 'landmark_solid', x: pyX - 85, y: pyY - 85, w: 170, h: 170, hp: Infinity });
      reservedZones.push({ x: pyX - 175, y: pyY - 175, w: 350, h: 350 });
    }

    // 3. Shipping Containers (Konteyner Parkı)
    const containerColors = ['#2563eb', '#dc2626', '#d97706', '#16a34a', '#475569'];
    const containerSpawns = [
      // Cluster 1 (West Yard)
      { x: 1400, y: 1500, w: 120, h: 54 },
      { x: 1400, y: 1620, w: 120, h: 54 },
      { x: 1580, y: 1450, w: 54, h: 120 },
      { x: 1580, y: 1630, w: 54, h: 120 },
      // Cluster 2 (East Yard)
      { x: 2650, y: 1500, w: 120, h: 54 },
      { x: 2650, y: 1620, w: 120, h: 54 },
      { x: 2490, y: 1450, w: 54, h: 120 },
      { x: 2490, y: 1630, w: 54, h: 120 },
      // Cluster 3 (South Port)
      { x: 1800, y: 2400, w: 120, h: 54 },
      { x: 1980, y: 2400, w: 120, h: 54 },
      { x: 2160, y: 2400, w: 120, h: 54 },
      { x: 2340, y: 2400, w: 120, h: 54 }
    ];

    containerSpawns.forEach((ct, idx) => {
      this.obstacles.push({
        id: `container_${idx}`,
        type: 'container',
        color: containerColors[idx % containerColors.length],
        x: ct.x,
        y: ct.y,
        w: ct.w,
        h: ct.h,
        hp: Infinity
      });
      reservedZones.push({ x: ct.x - 55, y: ct.y - 55, w: ct.w + 110, h: ct.h + 110 });
    });

    // 6. Water Ponds (Göletler) — initialized early so random obstacles don't spawn inside ponds
    this.ponds.push(
      { x: 1200, y: 2200, radius: 140 },
      { x: 3000, y: 2100, radius: 160 },
      { x: 2100, y: 1700, radius: 120 }
    );

    // Helper: Ensure random obstacles maintain walkable gaps (>= 52px) so players NEVER wedge between props
    const isSpotClear = (cx, cy, radius, pad = 54) => {
      for (const rz of reservedZones) {
        if (cx + radius >= rz.x && cx - radius <= rz.x + rz.w && cy + radius >= rz.y && cy - radius <= rz.y + rz.h) {
          return false;
        }
      }
      for (const pond of this.ponds) {
        if (distance(cx, cy, pond.x, pond.y) < pond.radius + radius + 30) {
          return false;
        }
      }
      for (const cob of this.circularObstacles) {
        if (distance(cx, cy, cob.x, cob.y) < cob.radius + radius + pad) {
          return false;
        }
      }
      for (const ob of this.obstacles) {
        if (ob.type === 'crate') {
          const ox = ob.x + ob.w / 2;
          const oy = ob.y + ob.h / 2;
          if (distance(cx, cy, ox, oy) < radius + 35 + pad * 0.6) {
            return false;
          }
        }
      }
      return true;
    };

    // 4. Circular Obstacles: Trees (Trunk & Foliage) & Rocks & Explosive Barrels
    // A. Trees
    for (let i = 0; i < 65; i++) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const tx = 250 + Math.floor(Math.random() * (S - 500));
        const ty = 250 + Math.floor(Math.random() * (S - 500));
        if (isSpotClear(tx, ty, 18, 56)) {
          this.circularObstacles.push({
            id: `tree_${i}`,
            type: 'tree',
            x: tx,
            y: ty,
            radius: 18, // Solid trunk
            canopyRadius: 58 + Math.floor(Math.random() * 16),
            hp: Infinity
          });
          break;
        }
      }
    }

    // B. Natural Stone Rocks
    for (let i = 0; i < 40; i++) {
      const r = 32 + Math.floor(Math.random() * 20);
      for (let attempt = 0; attempt < 25; attempt++) {
        const rx = 300 + Math.floor(Math.random() * (S - 600));
        const ry = 300 + Math.floor(Math.random() * (S - 600));
        if (isSpotClear(rx, ry, r, 58)) {
          this.circularObstacles.push({
            id: `rock_${i}`,
            type: 'rock',
            x: rx,
            y: ry,
            radius: r,
            hp: Infinity
          });
          break;
        }
      }
    }

    // C. Explosive Red Barrels (Patlayıcı Kırmızı Variller!)
    for (let i = 0; i < 28; i++) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const ex = 400 + Math.floor(Math.random() * (S - 800));
        const ey = 400 + Math.floor(Math.random() * (S - 800));
        if (isSpotClear(ex, ey, 19, 52)) {
          this.circularObstacles.push({
            id: `barrel_${i}`,
            type: 'barrel',
            x: ex,
            y: ey,
            radius: 19,
            hp: 40,
            maxHp: 40
          });
          break;
        }
      }
    }

    // 5. Breakable Crates (Over 80 crates scattered with clear walkways)
    for (let i = 0; i < 85; i++) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const cx = 250 + Math.floor(Math.random() * (S - 500));
        const cy = 250 + Math.floor(Math.random() * (S - 500));
        if (isSpotClear(cx + 26, cy + 26, 28, 48)) {
          this.obstacles.push({
            id: `crate_${i}`,
            type: 'crate',
            x: cx,
            y: cy,
            w: 52,
            h: 52,
            hp: 55,
            maxHp: 55
          });
          break;
        }
      }
    }

    // 7. Bushes (Çalılar - 70+ Camouflage Bushes)
    for (let i = 0; i < 75; i++) {
      const bx = 200 + Math.floor(Math.random() * (S - 400));
      const by = 200 + Math.floor(Math.random() * (S - 400));
      this.bushes.push({
        id: `bush_${i}`,
        x: bx,
        y: by,
        radius: 48 + Math.floor(Math.random() * 22)
      });
    }

    // 8. Ground Loot Spawns (50+ weapons, scopes, armors, meds)
    const weaponKeys = ['ak47', 'm4a1', 'm870', 'mp5', 'mosin', 'm9'];
    for (let i = 0; i < 50; i++) {
      const lx = 300 + Math.floor(Math.random() * (S - 600));
      const ly = 300 + Math.floor(Math.random() * (S - 600));
      const wKey = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
      this.spawnLoot({
        x: lx,
        y: ly,
        type: 'weapon',
        itemKey: wKey,
        name: WEAPONS[wKey].name,
        icon: WEAPONS[wKey].icon
      });
    }

    // Scopes (2x, 4x, 8x - 8x is extremely rare)
    ['2x', '2x', '2x', '2x', '2x', '2x', '4x', '4x', '4x', '8x'].forEach(scopeKey => {
      this.spawnLoot({
        x: 400 + Math.floor(Math.random() * (S - 800)),
        y: 400 + Math.floor(Math.random() * (S - 800)),
        type: 'scope',
        itemKey: scopeKey,
        name: SCOPES[scopeKey].name,
        icon: '🔭'
      });
    });

    // Grenades (18 Tactical Frag Grenade loot drops)
    for (let i = 0; i < 18; i++) {
      const gx = 350 + Math.floor(Math.random() * (S - 700));
      const gy = 350 + Math.floor(Math.random() * (S - 700));
      this.spawnLoot({
        x: gx,
        y: gy,
        type: 'grenade',
        count: 2,
        name: 'El Bombası (x2)',
        icon: '💣'
      });
    }

    // Tactical Smoke & Shock/Impulse Grenades (Feature 5)
    if (this.features.tacticalGrenades) {
      for (let i = 0; i < 14; i++) {
        this.spawnLoot({
          x: 350 + Math.floor(Math.random() * (S - 700)),
          y: 350 + Math.floor(Math.random() * (S - 700)),
          type: 'smoke',
          count: 2,
          name: 'Sis Bombası (x2)',
          icon: '🌫️'
        });
      }
      for (let i = 0; i < 14; i++) {
        this.spawnLoot({
          x: 350 + Math.floor(Math.random() * (S - 700)),
          y: 350 + Math.floor(Math.random() * (S - 700)),
          type: 'impulse',
          count: 2,
          name: 'Şok Bombası (x2)',
          icon: '⚡'
        });
      }
    }

    // Biomes & Connecting Roads (Feature 1)
    if (this.features.biomesAndRoads) {
      this.roads = [
        // Main Cross Highways (N-S and W-E)
        { id: 'road_ns', x: 2045, y: 260, w: 110, h: 3680, style: 'cobble' },
        { id: 'road_we', x: 260, y: 2045, w: 3680, h: 110, style: 'cobble' },
        // Outer Ring Connector Dirt Roads connecting all 4 villages + Anatolian shore across Bosphorus
        { id: 'road_n', x: 920, y: 1080, w: 2920, h: 78, style: 'dirt' },
        { id: 'road_s', x: 920, y: 2950, w: 2920, h: 78, style: 'dirt' },
        { id: 'road_w', x: 920, y: 1080, w: 78, h: 1948, style: 'dirt' },
        { id: 'road_e', x: 3202, y: 1080, w: 78, h: 1948, style: 'dirt' }
      ];

      this.biomes = [
        { id: 'town_square', type: 'town_square', name: 'Kasaba Meydanı', x: 2100, y: 2100, radius: 360 },
        { id: 'port_w', type: 'port', name: 'Batı Limanı', x: 1360, y: 1410, w: 320, h: 380 },
        { id: 'port_e', type: 'port', name: 'Doğu Limanı', x: 2450, y: 1410, w: 360, h: 380 },
        { id: 'port_s', type: 'port', name: 'Güney Limanı', x: 1740, y: 2350, w: 780, h: 170 },
        { id: 'camp_ne', type: 'camp', name: 'Anadolu Çam Kampı', x: 3900, y: 1480, radius: 240 },
        { id: 'camp_sw', type: 'camp', name: 'Güney Kampı', x: 640, y: 2680, radius: 310 }
      ];
    }

    // Jump Pads (Feature 2)
    if (this.features.jumpPads) {
      const padSpots = [
        { id: 'pad_nw', x: 1140, y: 1140 },
        { id: 'pad_ne', x: 3060, y: 1140 },
        { id: 'pad_sw', x: 1140, y: 3060 },
        { id: 'pad_se', x: 3060, y: 3060 },
        { id: 'pad_w', x: 1740, y: 2100 },
        { id: 'pad_e', x: 2460, y: 2100 }
      ];
      padSpots.forEach(ps => {
        this.jumpPads.push({ ...ps, radius: 44 });
      });
    }

    // Electric 3D Scooters (Feature A)
    if (this.features.scooters) {
      const scooterColors = ['#facc15', '#38bdf8', '#f43f5e', '#4ade80', '#a855f7', '#fb923c'];
      const scooterSpots = [
        { x: 930, y: 1095 },
        { x: 3220, y: 1095 },
        { x: 930, y: 3020 },
        { x: 3220, y: 3020 },
        { x: 2100, y: 1270 },
        { x: 2100, y: 2920 },
        { x: 1520, y: 2100 },
        { x: 2680, y: 2100 },
        { x: 650, y: 1750 },
        { x: 3340, y: 2100 }
      ];
      scooterSpots.forEach((sp, idx) => {
        this.scooters.push({
          id: `scooter_${idx}`,
          x: sp.x,
          y: sp.y,
          angle: (idx * 0.9) % (Math.PI * 2),
          hp: 130,
          maxHp: 130,
          boost: 100,
          riderId: null,
          color: scooterColors[idx % scooterColors.length],
          lastRamAt: 0
        });
      });
    }

    // Armors, Helmets, Meds
    for (let i = 0; i < 45; i++) {
      const lx = 350 + Math.floor(Math.random() * (S - 700));
      const ly = 350 + Math.floor(Math.random() * (S - 700));
      const roll = Math.random();
      if (roll < 0.28) {
        // Vest (65% Lvl 1, 25% Lvl 2, 10% Lvl 3)
        const vRoll = Math.random();
        const lvl = vRoll < 0.65 ? 1 : (vRoll < 0.90 ? 2 : 3);
        this.spawnLoot({ x: lx, y: ly, type: 'vest', level: lvl, name: ARMORS[lvl].name, icon: ARMORS[lvl].icon, maxVest: ARMORS[lvl].maxVest, bonusVest: ARMORS[lvl].bonusVest });
      } else if (roll < 0.52) {
        // Helmet (65% Lvl 1, 25% Lvl 2, 10% Lvl 3)
        const hRoll = Math.random();
        const lvl = hRoll < 0.65 ? 1 : (hRoll < 0.90 ? 2 : 3);
        this.spawnLoot({ x: lx, y: ly, type: 'helmet', level: lvl, name: HELMETS[lvl].name, icon: HELMETS[lvl].icon, bonusHp: HELMETS[lvl].bonusHp });
      } else if (roll < 0.75) {
        this.spawnLoot({ x: lx, y: ly, type: 'heal', itemKey: 'soda', name: 'Enerji İçeceği', icon: '🥤' });
      } else {
        this.spawnLoot({ x: lx, y: ly, type: 'heal', itemKey: 'medkit', name: 'İlk Yardım Çantası', icon: '🩹' });
      }
    }
  }

  spawnLoot(item) {
    this.loot.push({
      id: Math.random().toString(36).substring(2, 9),
      ...item
    });
    this.lootDirty = true;
  }

  destroyCrate(crate) {
    if (!crate) return;
    this.dropCrateLoot(crate);
    const idx = this.obstacles.indexOf(crate);
    if (idx !== -1) {
      this.obstacles.splice(idx, 1);
    }
    this.cratesDirty = true;
  }

  destroyBarrel(barrel, events) {
    if (!barrel) return;
    const idx = this.circularObstacles.indexOf(barrel);
    if (idx !== -1) {
      this.circularObstacles.splice(idx, 1);
    }
    this.barrelsDirty = true;
    this.triggerBarrelExplosion(barrel, events);
  }

  dropCrateLoot(crate) {
    const drops = [];
    const roll = Math.random();
    if (roll < 0.45) {
      const wKeys = ['m870', 'ak47', 'm4a1', 'mp5', 'mosin'];
      const picked = wKeys[Math.floor(Math.random() * wKeys.length)];
      drops.push({ type: 'weapon', itemKey: picked, name: WEAPONS[picked].name, icon: WEAPONS[picked].icon });
      drops.push({ type: 'ammo', itemKey: WEAPONS[picked].ammoType, count: 40, name: `${WEAPONS[picked].ammoType.toUpperCase()} Mermi`, icon: '📦' });
    } else if (roll < 0.7) {
      const scopeRoll = Math.random();
      const s = scopeRoll < 0.65 ? '2x' : (scopeRoll < 0.94 ? '4x' : '8x');
      drops.push({ type: 'scope', itemKey: s, name: SCOPES[s].name, icon: '🔭' });
    } else if (roll < 0.85) {
      const isHelmet = Math.random() < 0.5;
      const lvlRoll = Math.random();
      const lvl = lvlRoll < 0.60 ? 1 : (lvlRoll < 0.88 ? 2 : 3);
      if (isHelmet) {
        drops.push({ type: 'helmet', level: lvl, name: HELMETS[lvl].name, icon: HELMETS[lvl].icon, bonusHp: HELMETS[lvl].bonusHp });
      } else {
        drops.push({ type: 'vest', level: lvl, name: ARMORS[lvl].name, icon: ARMORS[lvl].icon, maxVest: ARMORS[lvl].maxVest, bonusVest: ARMORS[lvl].bonusVest });
      }
    } else if (roll < 0.93) {
      drops.push({ type: 'grenade', count: 2, name: 'El Bombası (x2)', icon: '💣' });
    } else {
      drops.push({ type: 'heal', itemKey: 'medkit', name: 'İlk Yardım', icon: '🩹' });
      drops.push({ type: 'heal', itemKey: 'soda', name: 'Enerji İçeceği', icon: '🥤' });
    }

    drops.forEach((d, i) => {
      this.spawnLoot({
        x: crate.x + 26 + (i * 26 - 13),
        y: crate.y + 26 + (i * 12),
        ...d
      });
    });
  }

  triggerBarrelExplosion(barrel, events) {
    // Area of effect damage
    const aoeRadius = 160;
    const maxDamage = 85;

    // Damage nearby players
    for (const p of Object.values(this.players)) {
      if (!p.isAlive) continue;
      const d = distance(barrel.x, barrel.y, p.x, p.y);
      if (d < aoeRadius) {
        const falloff = 1 - (d / aoeRadius);
        const dmg = Math.round(maxDamage * falloff);
        this.damagePlayer(p, dmg, null, 'explosion', events);
      }
    }

    // Damage nearby crates
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (ob.type === 'crate') {
        const d = distance(barrel.x, barrel.y, ob.x + ob.w / 2, ob.y + ob.h / 2);
        if (d < aoeRadius) {
          ob.hp -= 80;
          this.cratesDirty = true;
          if (ob.hp <= 0) {
            this.destroyCrate(ob);
          }
        }
      }
    }

    events.push({
      type: 'explosion',
      x: barrel.x,
      y: barrel.y,
      radius: aoeRadius
    });
  }

  handlePlayerInput(playerId, data) {
    const p = this.players[playerId];
    if (!p || !p.isAlive) return;

    if (data.movement) {
      const mx = Math.max(-1, Math.min(1, data.movement.x || 0));
      const my = Math.max(-1, Math.min(1, data.movement.y || 0));
      const len = Math.sqrt(mx * mx + my * my);
      if (len > 0) {
        p.movement = { x: mx / len, y: my / len };
      } else {
        p.movement = { x: 0, y: 0 };
      }
    }

    if (typeof data.angle === 'number') {
      p.angle = data.angle;
    }

    if (typeof data.isShooting === 'boolean') {
      p.isShooting = data.isShooting;
    }

    if (typeof data.isBoosting === 'boolean') {
      p.isBoosting = data.isBoosting;
    }

    if (data.action === 'reload') {
      if (!p.isParachuting) this.reloadPlayerWeapon(p);
    } else if (data.action === 'switch_slot') {
      if (['primary', 'secondary', 'melee', 'grenade', 'smoke', 'impulse'].includes(data.slot)) {
        if (data.slot === 'secondary' && !p.weapons.secondary) return;
        if (data.slot === 'grenade' && (p.grenades || 0) <= 0) return;
        if (data.slot === 'smoke' && (!this.features.tacticalGrenades || (p.smokeGrenades || 0) <= 0)) return;
        if (data.slot === 'impulse' && (!this.features.tacticalGrenades || (p.impulseGrenades || 0) <= 0)) return;
        p.activeSlot = data.slot;
      }
    } else if (data.action === 'throw_grenade') {
      if (p.isParachuting) return;
      const kind = data.grenadeType || (p.activeSlot === 'smoke' ? 'smoke' : p.activeSlot === 'impulse' ? 'impulse' : 'frag');
      this.throwTacticalGrenade(p, kind, data.targetX, data.targetY);
    } else if (data.action === 'grenade_cook_explode') {
      if (p.isParachuting) return;
      if ((p.grenades || 0) > 0) {
        p.grenades -= 1;
        this.explodeGrenadeAt(p.x, p.y, p.id, 130, 100, []);
        if (p.grenades <= 0 && p.activeSlot === 'grenade') {
          p.activeSlot = p.weapons.primary ? 'primary' : 'melee';
        }
      }
    } else if (data.action === 'use_heal') {
      if (p.isParachuting) return;
      this.useHealingItem(p, data.healType);
    } else if (data.action === 'pickup') {
      if (p.isParachuting) return;
      // Smart interact: dismount scooter -> open nearby airdrop -> pickup loot -> mount nearby scooter
      if (p.scooterId) {
        this.dismountScooter(p);
      } else if (!this.tryOpenNearbyAirdrop(p)) {
        const picked = this.pickupNearestLoot(p);
        if (!picked && this.features.scooters) {
          this.tryMountNearbyScooter(p);
        }
      }
    } else if (data.action === 'toggle_scooter') {
      if (!this.features.scooters) return;
      if (p.scooterId) this.dismountScooter(p);
      else this.tryMountNearbyScooter(p);
    } else if (data.action === 'scooter_bell') {
      if (p.scooterId) {
        this._pendingEvents = this._pendingEvents || [];
        this._pendingEvents.push({ type: 'scooter_bell', x: p.x, y: p.y, playerId: p.id });
      }
    } else if (data.action === 'emote') {
      if (!this.features.audioAndEmotes) return;
      const em = SURVIVAL_EMOTES.find(e => e.id === data.emoteId) || SURVIVAL_EMOTES[Math.floor(Math.random() * SURVIVAL_EMOTES.length)];
      p.activeEmote = { id: em.id, icon: em.icon, label: em.label, until: Date.now() + 2600 };
      this._pendingEvents = this._pendingEvents || [];
      this._pendingEvents.push({ type: 'emote', playerId: p.id, emoteId: em.id, x: p.x, y: p.y });
    }
  }

  throwTacticalGrenade(p, kind, rawTx, rawTy) {
    if (kind === 'smoke') {
      if (!this.features.tacticalGrenades || (p.smokeGrenades || 0) <= 0) return;
      p.smokeGrenades -= 1;
    } else if (kind === 'impulse') {
      if (!this.features.tacticalGrenades || (p.impulseGrenades || 0) <= 0) return;
      p.impulseGrenades -= 1;
    } else {
      if ((p.grenades || 0) <= 0) return;
      p.grenades -= 1;
    }

    const now = Date.now();
    const startX = p.x;
    const startY = p.y;
    const targetX = Math.max(30, Math.min(MAP_SIZE - 30, Number(rawTx) || (startX + Math.cos(p.angle) * 260)));
    const targetY = Math.max(30, Math.min(MAP_SIZE - 30, Number(rawTy) || (startY + Math.sin(p.angle) * 260)));
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const flightDuration = Math.min(720, Math.max(360, Math.round(dist * 1.35)));
    const fuseMs = kind === 'smoke' ? (flightDuration + 350) : kind === 'impulse' ? (flightDuration + 550) : 2800;

    this.thrownGrenades.push({
      id: Math.random().toString(36).substring(2, 9),
      kind,
      shooterId: p.id,
      startX,
      startY,
      targetX,
      targetY,
      x: startX,
      y: startY,
      startTime: now,
      landTime: now + flightDuration,
      fuseEndTime: now + fuseMs,
      radius: kind === 'smoke' ? 185 : kind === 'impulse' ? 175 : 130,
      damage: kind === 'frag' ? 100 : 0
    });

    if (kind === 'frag' && p.grenades <= 0 && p.activeSlot === 'grenade') {
      p.activeSlot = p.weapons.primary ? 'primary' : 'melee';
    } else if (kind === 'smoke' && p.smokeGrenades <= 0 && p.activeSlot === 'smoke') {
      p.activeSlot = p.weapons.primary ? 'primary' : 'melee';
    } else if (kind === 'impulse' && p.impulseGrenades <= 0 && p.activeSlot === 'impulse') {
      p.activeSlot = p.weapons.primary ? 'primary' : 'melee';
    }
  }

  tryMountNearbyScooter(p) {
    if (!this.features.scooters || p.scooterId) return false;
    let best = null;
    let bestDist = 92;
    for (const sc of this.scooters) {
      if (sc.riderId || sc.hp <= 0) continue;
      const d = distance(p.x, p.y, sc.x, sc.y);
      if (d <= bestDist) {
        bestDist = d;
        best = sc;
      }
    }
    if (!best) return false;
    best.riderId = p.id;
    p.scooterId = best.id;
    p.isShooting = false;
    p.healingItem = null;
    p.x = best.x;
    p.y = best.y;
    this._pendingEvents = this._pendingEvents || [];
    this._pendingEvents.push({ type: 'scooter_mount', x: p.x, y: p.y, playerId: p.id });
    return true;
  }

  dismountScooter(p) {
    if (!p.scooterId) return;
    const sc = this.scooters.find(s => s.id === p.scooterId);
    if (sc && sc.riderId === p.id) {
      sc.riderId = null;
    }
    p.scooterId = null;
    p.isBoosting = false;
  }

  tryOpenNearbyAirdrop(p) {
    if (!this.features.airdrops) return false;
    for (const drop of this.airdrops) {
      if (!drop.landed || drop.opened) continue;
      if (distance(p.x, p.y, drop.x, drop.y) <= 95) {
        drop.opened = true;
        drop.openedAt = Date.now();
        // Guaranteed Legendary Airdrop Loot!
        const specialWeapon = Math.random() < 0.55 ? 'awm' : 'rpg';
        const items = [
          { type: 'weapon', itemKey: specialWeapon, name: WEAPONS[specialWeapon].name, icon: WEAPONS[specialWeapon].icon },
          { type: 'ammo', itemKey: '762', count: specialWeapon === 'rpg' ? 6 : 20, name: '7.62 / Roket Cephane', icon: '📦' },
          { type: Math.random() < 0.5 ? 'helmet' : 'vest', level: 3, ...(Math.random() < 0.5
            ? { type: 'helmet', name: HELMETS[3].name, icon: HELMETS[3].icon, bonusHp: HELMETS[3].bonusHp }
            : { type: 'vest', name: ARMORS[3].name, icon: ARMORS[3].icon, maxVest: ARMORS[3].maxVest, bonusVest: ARMORS[3].bonusVest }) },
          { type: 'scope', itemKey: Math.random() < 0.65 ? '8x' : '4x', name: SCOPES['8x'].name, icon: '🔭' },
          { type: 'heal', itemKey: 'medkit', name: 'İlk Yardım Çantası', icon: '🩹' }
        ];
        items.forEach((it, idx) => {
          const ang = (idx / items.length) * Math.PI * 2;
          this.spawnLoot({
            x: drop.x + Math.cos(ang) * 44,
            y: drop.y + Math.sin(ang) * 44,
            ...it
          });
        });
        this._pendingEvents = this._pendingEvents || [];
        this._pendingEvents.push({ type: 'airdrop_opened', x: drop.x, y: drop.y, playerId: p.id });
        return true;
      }
    }
    return false;
  }

  isOnRoad(x, y) {
    if (this.bridges && this.bridges.length) {
      for (const br of this.bridges) {
        if (x >= br.x && x <= br.x + br.w && y >= br.y && y <= br.y + br.h) return true;
      }
    }
    if (!this.features.biomesAndRoads || !this.roads.length) return false;
    for (const r of this.roads) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
    }
    return false;
  }

  isOnBridge(x, y) {
    if (!this.bridges || !this.bridges.length) return false;
    for (const br of this.bridges) {
      if (x >= br.x && x <= br.x + br.w && y >= br.y && y <= br.y + br.h) return true;
    }
    return false;
  }

  isInsideHouse(x, y) {
    for (const hr of this.houseRects) {
      if (x >= hr.x && x <= hr.x + hr.w && y >= hr.y && y <= hr.y + hr.h) return true;
    }
    return false;
  }

  reloadPlayerWeapon(p) {
    const active = p.weapons[p.activeSlot];
    if (!active || active.isMelee || active.isReloading) return;
    if (active.ammo >= active.magSize) return;

    const availableAmmo = p.ammo[active.ammoType] || 0;
    if (availableAmmo <= 0) return;

    active.isReloading = true;
    active.reloadEndTime = Date.now() + active.reloadTime;
  }

  useHealingItem(p, type) {
    if (p.healingItem) return;
    if (type === 'bandage') {
      if (p.hp >= 75 || p.heals.bandage <= 0) return;
      p.healingItem = 'bandage';
      p.healingTotal = 2000;
      p.healingUntil = Date.now() + 2000;
    } else if (type === 'medkit') {
      if (p.hp >= 100 || p.heals.medkit <= 0) return;
      p.healingItem = 'medkit';
      p.healingTotal = 4500;
      p.healingUntil = Date.now() + 4500;
    } else if (type === 'soda') {
      if (p.boost >= 100 || p.heals.soda <= 0) return;
      p.healingItem = 'soda';
      p.healingTotal = 2000;
      p.healingUntil = Date.now() + 2000;
    }
  }

  recalculatePlayerMaxHp(p) {
    const baseHp = 100;
    const helmetBonus = (p.helmetLevel && HELMETS[p.helmetLevel]) ? HELMETS[p.helmetLevel].bonusHp : 0;
    const prevMax = p.maxHp || 100;
    const newMax = baseHp + helmetBonus;
    p.maxHp = newMax;
    // When maxHp increases from helmet, give the player the HP difference immediately!
    if (newMax > prevMax) {
      p.hp = Math.min(newMax, p.hp + (newMax - prevMax));
    } else if (p.hp > newMax) {
      p.hp = newMax;
    }
  }

  pickupNearestLoot(p) {
    // Find closest loot within 80px
    let closestItem = null;
    let closestDist = 80;
    let closestIndex = -1;

    for (let i = 0; i < this.loot.length; i++) {
      const item = this.loot[i];
      const d = distance(p.x, p.y, item.x, item.y);
      if (d <= closestDist) {
        closestDist = d;
        closestItem = item;
        closestIndex = i;
      }
    }

    if (!closestItem || closestIndex === -1) return false;

    let dropItem = null;

    if (closestItem.type === 'weapon') {
      const wObj = { ...WEAPONS[closestItem.itemKey], ammo: closestItem.ammo ?? WEAPONS[closestItem.itemKey].magSize, isReloading: false };
      if (!p.weapons.primary) {
        p.weapons.primary = wObj;
        p.activeSlot = 'primary';
      } else if (!p.weapons.secondary) {
        p.weapons.secondary = wObj;
        p.activeSlot = 'secondary';
      } else {
        // Both gun slots full: replace currently active slot (or primary if melee)
        const targetSlot = p.activeSlot === 'secondary' ? 'secondary' : 'primary';
        const oldW = p.weapons[targetSlot];
        if (oldW && !oldW.isMelee) {
          dropItem = {
            type: 'weapon',
            itemKey: oldW.id,
            name: oldW.name,
            icon: oldW.icon,
            ammo: oldW.ammo
          };
        }
        p.weapons[targetSlot] = wObj;
      }
    } else if (closestItem.type === 'scope') {
      // If player already has a scope (other than default 1x), drop it back to the ground!
      if (p.scope && p.scope !== '1x') {
        dropItem = {
          type: 'scope',
          itemKey: p.scope,
          name: SCOPES[p.scope]?.name || `${p.scope} Dürbün`,
          icon: '🔭'
        };
      }
      p.scope = closestItem.itemKey;
    } else if (closestItem.type === 'vest') {
      // If player already has a vest, drop old vest with its remaining shield!
      if (p.vestLevel > 0) {
        dropItem = {
          type: 'vest',
          level: p.vestLevel,
          name: ARMORS[p.vestLevel].name,
          icon: ARMORS[p.vestLevel].icon,
          maxVest: ARMORS[p.vestLevel].maxVest,
          currentVest: p.vest
        };
      }
      p.vestLevel = closestItem.level;
      p.vest = closestItem.currentVest !== undefined ? closestItem.currentVest : ARMORS[closestItem.level].maxVest;
    } else if (closestItem.type === 'helmet') {
      // If player already has a helmet, drop old helmet!
      const oldLvl = p.helmetLevel || 0;
      if (oldLvl > 0) {
        dropItem = {
          type: 'helmet',
          level: oldLvl,
          name: HELMETS[oldLvl].name,
          icon: HELMETS[oldLvl].icon,
          bonusHp: HELMETS[oldLvl].bonusHp
        };
      }
      p.helmetLevel = closestItem.level;
      this.recalculatePlayerMaxHp(p);
    } else if (closestItem.type === 'heal') {
      if ((p.heals[closestItem.itemKey] || 0) < 5) {
        p.heals[closestItem.itemKey] = (p.heals[closestItem.itemKey] || 0) + 1;
      } else {
        return; // Full, don't consume
      }
    } else if (closestItem.type === 'ammo') {
      p.ammo[closestItem.itemKey] = (p.ammo[closestItem.itemKey] || 0) + (closestItem.count || 30);
    } else if (closestItem.type === 'grenade') {
      p.grenades = Math.min(6, (p.grenades || 0) + (closestItem.count || 2));
    } else if (closestItem.type === 'smoke') {
      p.smokeGrenades = Math.min(4, (p.smokeGrenades || 0) + (closestItem.count || 2));
    } else if (closestItem.type === 'impulse') {
      p.impulseGrenades = Math.min(4, (p.impulseGrenades || 0) + (closestItem.count || 2));
    }

    // Remove picked item from world
    this.loot.splice(closestIndex, 1);
    this.lootDirty = true;

    this._pendingEvents = this._pendingEvents || [];
    this._pendingEvents.push({ type: 'pickup', playerId: p.id, itemType: closestItem.type, x: p.x, y: p.y });

    // If an equipped item was replaced, drop it right where the player is standing!
    if (dropItem) {
      this.spawnLoot({
        x: p.x + (Math.random() * 24 - 12),
        y: p.y + (Math.random() * 24 - 12),
        ...dropItem
      });
    }
    return true;
  }

  updateZone(now) {
    if (this.mode !== 'battle_royale') return;

    if (!this.zone.isShrinking) {
      // Waiting phase -> start shrinking toward pre-picked random target!
      if (now >= this.zone.nextPhaseTime) {
        this.zone.phase++;
        this.zone.isShrinking = true;
        this.zone.startX = this.zone.x;
        this.zone.startY = this.zone.y;
        this.zone.startRadius = this.zone.currentRadius;
        this.zone.shrinkStartTime = now;
        this.zone.shrinkDuration = Math.max(12000, 20000 - this.zone.phase * 1200);
        this.zone.damagePerSecond = 3 + this.zone.phase * 1.6;
      }
    } else {
      // Actively shrinking BOTH radius and center toward (targetX, targetY)
      const t = Math.min(1, Math.max(0, (now - this.zone.shrinkStartTime) / Math.max(1, this.zone.shrinkDuration)));
      this.zone.currentRadius = this.zone.startRadius + (this.zone.targetRadius - this.zone.startRadius) * t;
      this.zone.x = this.zone.startX + (this.zone.targetX - this.zone.startX) * t;
      this.zone.y = this.zone.startY + (this.zone.targetY - this.zone.startY) * t;

      if (t >= 1) {
        this.zone.isShrinking = false;
        this.zone.x = this.zone.targetX;
        this.zone.y = this.zone.targetY;
        this.zone.currentRadius = this.zone.targetRadius;

        const minRadius = 110;
        const nextR = Math.max(minRadius, Math.round(this.zone.currentRadius * 0.62));
        const nextCenter = this.pickRandomZoneTarget(this.zone.x, this.zone.y, this.zone.currentRadius, nextR);
        this.zone.targetX = nextCenter.x;
        this.zone.targetY = nextCenter.y;
        this.zone.targetRadius = nextR;
        this.zone.nextPhaseTime = now + 16000;
      }
    }
  }

  findClearAirdropSpot() {
    const zX = this.zone?.x || MAP_SIZE / 2;
    const zY = this.zone?.y || MAP_SIZE / 2;
    const maxDist = Math.max(220, (this.zone?.currentRadius || 1600) * 0.66);
    const pad = 74;

    const isClear = (cx, cy) => {
      if (cx < 320 || cx > MAP_SIZE - 320 || cy < 320 || cy > MAP_SIZE - 320) return false;
      for (const ob of this.obstacles) {
        if (cx >= ob.x - pad && cx <= ob.x + ob.w + pad && cy >= ob.y - pad && cy <= ob.y + ob.h + pad) return false;
      }
      for (const hr of this.houseRects) {
        if (cx >= hr.x - pad && cx <= hr.x + hr.w + pad && cy >= hr.y - pad && cy <= hr.y + hr.h + pad) return false;
      }
      for (const cob of this.circularObstacles) {
        if (distance(cx, cy, cob.x, cob.y) < cob.radius + pad) return false;
      }
      for (const pond of this.ponds) {
        if (distance(cx, cy, pond.x, pond.y) < pond.radius + 55) return false;
      }
      for (const rv of this.rivers) {
        if (cx >= rv.x - 65 && cx <= rv.x + rv.w + 65 && cy >= rv.y && cy <= rv.y + rv.h) return false;
      }
      for (const jp of this.jumpPads) {
        if (distance(cx, cy, jp.x, jp.y) < jp.radius + 65) return false;
      }
      for (const ad of this.airdrops) {
        if (distance(cx, cy, ad.x, ad.y) < 160) return false;
      }
      return true;
    };

    for (let attempt = 0; attempt < 90; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * maxDist;
      const candX = Math.round(zX + Math.cos(ang) * dist);
      const candY = Math.round(zY + Math.sin(ang) * dist);
      if (isClear(candX, candY)) return { x: candX, y: candY };
    }
    // Guaranteed open fallback on main cross-road clearing near zone center
    const fallbackPoints = [
      { x: 2100, y: 1420 }, { x: 2100, y: 2740 },
      { x: 1420, y: 2100 }, { x: 2740, y: 2100 }
    ];
    for (const fp of fallbackPoints) {
      if (isClear(fp.x, fp.y)) return fp;
    }
    return { x: Math.round(zX), y: Math.round(zY) };
  }

  updateAirdrops(now, dt, events) {
    if (!this.features.airdrops) return;

    // Spawn new airdrop periodically on GUARANTEED OPEN GROUND inside safe zone!
    if (now >= this.nextAirdropTime && this.airdrops.filter(a => !a.opened).length < 3) {
      const spot = this.findClearAirdropSpot();
      this.airdrops.push({
        id: `drop_${now.toString(36)}`,
        x: spot.x,
        y: spot.y,
        z: 440,
        landed: false,
        opened: false,
        openedAt: 0
      });
      this.nextAirdropTime = now + 38000;
      events.push({ type: 'airdrop_incoming', x: spot.x, y: spot.y });
    }

    for (let i = this.airdrops.length - 1; i >= 0; i--) {
      const a = this.airdrops[i];
      if (!a.landed) {
        a.z = Math.max(0, a.z - 58 * dt);
        if (a.z <= 0) {
          a.landed = true;
          events.push({ type: 'airdrop_landed', x: a.x, y: a.y });
        }
      } else if (a.opened && now - a.openedAt > 5000) {
        this.airdrops.splice(i, 1);
      }
    }
  }

  updateBombardment(now, dt, events) {
    if (!this.features.bombardment || this.mode !== 'battle_royale' || this.victoryPhase) return;

    if (!this.bombardment && now >= this.nextBombardmentTime && (this.zone?.currentRadius || 2000) > 450) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * Math.max(150, this.zone.currentRadius * 0.55);
      const bx = Math.max(450, Math.min(MAP_SIZE - 450, this.zone.x + Math.cos(ang) * dist));
      const by = Math.max(450, Math.min(MAP_SIZE - 450, this.zone.y + Math.sin(ang) * dist));
      this.bombardment = {
        id: `bomb_${now.toString(36)}`,
        x: Math.round(bx),
        y: Math.round(by),
        radius: 260,
        state: 'warning',
        warnEndTime: now + 5000,
        endTime: now + 11200,
        nextShellAt: now + 5000,
        shells: []
      };
      this.nextBombardmentTime = now + 36000;
      events.push({ type: 'bombardment_warn', x: this.bombardment.x, y: this.bombardment.y, radius: 260 });
    }

    if (!this.bombardment) return;
    const b = this.bombardment;

    if (b.state === 'warning' && now >= b.warnEndTime) {
      b.state = 'active';
    }

    if (b.state === 'active' && now < b.endTime && now >= b.nextShellAt) {
      b.nextShellAt = now + 760;
      const sAng = Math.random() * Math.PI * 2;
      const sDist = Math.sqrt(Math.random()) * (b.radius - 35);
      const sx = Math.round(b.x + Math.cos(sAng) * sDist);
      const sy = Math.round(b.y + Math.sin(sAng) * sDist);
      b.shells.push({
        id: Math.random().toString(36).slice(2, 8),
        x: sx,
        y: sy,
        z: 640,
        maxZ: 640,
        impactRadius: 102
      });
      events.push({ type: 'missile_incoming', x: sx, y: sy });
    }

    for (let i = b.shells.length - 1; i >= 0; i--) {
      const sh = b.shells[i];
      sh.z -= 520 * dt;
      if (sh.z <= 0) {
        events.push({ type: 'explosion', x: sh.x, y: sh.y, radius: sh.impactRadius, isBombardment: true });
        for (const victim of Object.values(this.players)) {
          if (!victim.isAlive || now < victim.invulnerableUntil) continue;
          if (this.isInsideHouse(victim.x, victim.y)) continue; // Safe inside houses!
          const d = distance(sh.x, sh.y, victim.x, victim.y);
          if (d <= sh.impactRadius) {
            const dmg = Math.round(76 * (0.35 + 0.65 * (1 - d / sh.impactRadius)));
            this.damagePlayer(victim, dmg, null, 'bombardment', events);
          }
        }
        // Missiles also shatter crates & trigger barrels on impact!
        for (let cIdx = this.obstacles.length - 1; cIdx >= 0; cIdx--) {
          const ob = this.obstacles[cIdx];
          if (ob.type === 'crate' && distance(sh.x, sh.y, ob.x + ob.w / 2, ob.y + ob.h / 2) <= sh.impactRadius) {
            ob.hp -= 80;
            this.cratesDirty = true;
            if (ob.hp <= 0) this.destroyCrate(ob);
          }
        }
        for (let bIdx = this.circularObstacles.length - 1; bIdx >= 0; bIdx--) {
          const cob = this.circularObstacles[bIdx];
          if (cob.type === 'barrel' && distance(sh.x, sh.y, cob.x, cob.y) <= sh.impactRadius) {
            cob.hp = 0;
            this.barrelsDirty = true;
            this.destroyBarrel(cob, events);
          }
        }
        b.shells.splice(i, 1);
      }
    }

    if (now >= b.endTime && b.shells.length === 0) {
      this.bombardment = null;
    }
  }

  applyImpulseExplosion(x, y, radius, events) {
    events.push({ type: 'impulse', x, y, radius });
    for (const target of Object.values(this.players)) {
      if (!target.isAlive) continue;
      const dx = target.x - x;
      const dy = target.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius) {
        const ang = d > 1 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
        const strength = (1 - d / radius) * 18 + 11;
        target.knockVx = (target.knockVx || 0) + Math.cos(ang) * strength;
        target.knockVy = (target.knockVy || 0) + Math.sin(ang) * strength;
        if (!target.airborne) {
          target.airborne = {
            startTime: Date.now(),
            duration: 520,
            vx: Math.cos(ang) * strength * 0.45,
            vy: Math.sin(ang) * strength * 0.45,
            peakHeight: 88
          };
        }
      }
    }
  }

  updateBots(now) {
    if (!this.features.aiBots || this.botCount <= 0) return;

    const allPlayers = Object.values(this.players);
    for (const bot of allPlayers) {
      if (!bot.isBot || !bot.isAlive || !bot.botAi || bot.isParachuting) continue;
      if (now < bot.botAi.nextThinkAt) continue;

      const ai = bot.botAi;
      const prof = BOT_DIFFICULTY_PROFILES[ai.difficulty || bot.botDifficulty || 'medium'] || BOT_DIFFICULTY_PROFILES.medium;
      ai.nextThinkAt = now + prof.thinkMinMs + Math.random() * (prof.thinkMaxMs - prof.thinkMinMs);

      // Periodic strafe direction switch for smarter combat unpredictability
      if (prof.strafeEnabled && now >= (ai.nextStrafeFlipAt || 0)) {
        ai.strafeDir *= -1;
        ai.nextStrafeFlipAt = now + (ai.difficulty === 'hard' ? (1100 + Math.random() * 1400) : (2200 + Math.random() * 2000));
      }

      // Anti-stuck check
      if (now >= ai.stuckCheckAt) {
        if (distance(bot.x, bot.y, ai.lastCheckX, ai.lastCheckY) < 28 && !bot.isShooting) {
          ai.roamX = Math.max(450, Math.min(MAP_SIZE - 450, bot.x + (Math.random() - 0.5) * 900));
          ai.roamY = Math.max(450, Math.min(MAP_SIZE - 450, bot.y + (Math.random() - 0.5) * 900));
          ai.strafeDir *= -1;
        }
        ai.lastCheckX = bot.x;
        ai.lastCheckY = bot.y;
        ai.stuckCheckAt = now + 1600;
      }

      // 1. Heal if wounded (threshold depends on difficulty tier!)
      if (!bot.healingItem && bot.hp < prof.healThreshold) {
        if (bot.heals.medkit > 0) this.useHealingItem(bot, 'medkit');
        else if (bot.heals.bandage > 0) this.useHealingItem(bot, 'bandage');
      } else if (!bot.healingItem && bot.boost < (ai.difficulty === 'hard' ? 65 : 30) && bot.heals.soda > 0) {
        this.useHealingItem(bot, 'soda');
      }

      // 2. Find closest VISIBLE enemy (sight range scales by difficulty tier!)
      let enemy = null;
      let enemyDist = prof.aggroRange;
      for (const other of allPlayers) {
        if (other.id === bot.id || !other.isAlive) continue;
        const d = distance(bot.x, bot.y, other.x, other.y);
        if (d > enemyDist) continue;
        // Respect stealth: bots can't see players hiding in clouds/smoke/bushes unless shooting or very close
        const hiddenInBush = this.bushes.some(b => distance(other.x, other.y, b.x, b.y) < b.radius);
        if ((other.inCloud || hiddenInBush) && !other.isShooting && d > 110) continue;
        enemyDist = d;
        enemy = other;
      }

      // 3. Check zone urgency
      const distToZoneCenter = this.zone ? distance(bot.x, bot.y, this.zone.x, this.zone.y) : 0;
      const outsideOrEdge = this.mode === 'battle_royale' && this.zone && (distToZoneCenter > this.zone.currentRadius * 0.84);

      const hasGun = Boolean(bot.weapons.primary && !bot.weapons.primary.isMelee);
      const activeW = bot.weapons[bot.activeSlot];
      if (hasGun && bot.activeSlot === 'melee') {
        bot.activeSlot = 'primary';
      }
      // Give bots gentle reserve ammo so they stay fun opponents
      if (hasGun && activeW && activeW.ammoType && (bot.ammo[activeW.ammoType] || 0) < 15) {
        bot.ammo[activeW.ammoType] = 30;
      }

      // Priority 0 (Hard bots): Actively dodge active bombardment missiles & live frag grenades!
      if (prof.dodgeHazards) {
        let hazardX = null;
        let hazardY = null;
        for (const g of this.thrownGrenades) {
          if (g.kind === 'frag' && distance(bot.x, bot.y, g.x, g.y) < (g.radius || 130) + 55) {
            hazardX = g.x;
            hazardY = g.y;
            break;
          }
        }
        if (hazardX === null && this.bombardment && this.bombardment.shells) {
          for (const sh of this.bombardment.shells) {
            if (distance(bot.x, bot.y, sh.x, sh.y) < (sh.impactRadius || 102) + 55) {
              hazardX = sh.x;
              hazardY = sh.y;
              break;
            }
          }
        }
        if (hazardX !== null) {
          const fleeAng = Math.atan2(bot.y - hazardY, bot.x - hazardX);
          bot.movement = { x: Math.cos(fleeAng), y: Math.sin(fleeAng) };
          bot.angle = fleeAng;
          bot.isShooting = false;
          continue;
        }
      }

      // Priority A: Flee Red Zone toward targetX/targetY
      if (outsideOrEdge) {
        const ang = Math.atan2((this.zone.targetY || this.zone.y) - bot.y, (this.zone.targetX || this.zone.x) - bot.x);
        bot.movement = { x: Math.cos(ang), y: Math.sin(ang) };
        bot.angle = ang;
        bot.isShooting = false;
        bot.isBoosting = Boolean(bot.scooterId);
        if (prof.useScooters && !bot.scooterId && this.features.scooters) {
          this.tryMountNearbyScooter(bot);
        }
        continue;
      }

      // Priority B: Grab nearby loot or hunt landed Airdrops
      if (!bot.scooterId) {
        this.tryOpenNearbyAirdrop(bot);
      }
      if (prof.huntAirdrops && (!enemy || enemyDist > 380)) {
        const targetDrop = this.airdrops.find(a => a.landed && !a.opened && distance(bot.x, bot.y, a.x, a.y) < 760);
        if (targetDrop) {
          const dDrop = distance(bot.x, bot.y, targetDrop.x, targetDrop.y);
          const ang = Math.atan2(targetDrop.y - bot.y, targetDrop.x - bot.x);
          bot.movement = { x: Math.cos(ang), y: Math.sin(ang) };
          bot.angle = ang;
          bot.isShooting = false;
          if (dDrop < 95) {
            if (bot.scooterId) this.dismountScooter(bot);
            this.tryOpenNearbyAirdrop(bot);
          }
          continue;
        }
      }

      let wantLoot = null;
      let wantLootDist = hasGun ? prof.lootRangeArmed : prof.lootRangeUnarmed;
      for (const item of this.loot) {
        const needed =
          (!hasGun && item.type === 'weapon') ||
          (item.type === 'vest' && item.level > bot.vestLevel) ||
          (item.type === 'helmet' && item.level > bot.helmetLevel) ||
          (item.type === 'heal' && (bot.heals[item.itemKey] || 0) < (ai.difficulty === 'hard' ? 3 : 2)) ||
          (item.type === 'weapon' && (item.itemKey === 'awm' || item.itemKey === 'rpg' || (ai.difficulty === 'hard' && hasGun && bot.weapons.primary?.id === 'm9' && (item.itemKey === 'ak47' || item.itemKey === 'm4a1'))));
        if (!needed) continue;
        const d = distance(bot.x, bot.y, item.x, item.y);
        if (d < wantLootDist) {
          wantLootDist = d;
          wantLoot = item;
        }
      }

      if (wantLoot && (!enemy || !hasGun)) {
        if (bot.scooterId && wantLootDist < 120) this.dismountScooter(bot);
        const ang = Math.atan2(wantLoot.y - bot.y, wantLoot.x - bot.x);
        bot.movement = { x: Math.cos(ang), y: Math.sin(ang) };
        bot.angle = ang;
        bot.isShooting = false;
        if (wantLootDist <= 75) {
          this.pickupNearestLoot(bot);
        }
        continue;
      }

      // Priority C: Engage enemy!
      if (enemy && (hasGun || enemyDist < 140)) {
        if (bot.scooterId) this.dismountScooter(bot);
        // Predictive target leading for Medium / Hard bots!
        const leadSteps = prof.leadFactor * Math.min(18, enemyDist / 28);
        const predX = enemy.x + (enemy.movement?.x || 0) * 6.5 * leadSteps;
        const predY = enemy.y + (enemy.movement?.y || 0) * 6.5 * leadSteps;
        const toEnemy = Math.atan2(predY - bot.y, predX - bot.x);
        bot.angle = toEnemy + (Math.random() - 0.5) * 2 * prof.aimJitter;

        // Hard bots tactically lob a frag grenade when enemy is at sweet-spot range!
        if (prof.throwGrenades && bot.grenades > 0 && enemyDist > 170 && enemyDist < 420 && (now - (ai.lastGrenadeAt || 0)) > 7500) {
          ai.lastGrenadeAt = now;
          this.throwTacticalGrenade(bot, 'frag', predX, predY);
        }

        const desiredDist = hasGun ? (ai.difficulty === 'hard' ? 290 : 240) : 45;
        let moveAng = toEnemy;
        if (ai.difficulty === 'hard' && bot.hp < 42 && hasGun) {
          // Tactical kite backwards when wounded!
          moveAng = toEnemy + Math.PI + ai.strafeDir * 0.45;
        } else if (enemyDist < desiredDist * 0.72) {
          moveAng = toEnemy + Math.PI + (prof.strafeEnabled ? ai.strafeDir * 0.6 : 0);
        } else if (enemyDist < desiredDist * 1.45) {
          moveAng = prof.strafeEnabled ? (toEnemy + ai.strafeDir * (Math.PI / 2)) : toEnemy;
        }
        bot.movement = { x: Math.cos(moveAng), y: Math.sin(moveAng) };
        const inShootRange = enemyDist < (hasGun ? prof.shootRange : 85);
        bot.isShooting = inShootRange && (Math.random() <= prof.shootChance);
        continue;
      }

      // Priority D: Roam toward safe zone / airdrops / POIs
      bot.isShooting = false;
      bot.isBoosting = false;
      const distRoam = distance(bot.x, bot.y, ai.roamX, ai.roamY);
      if (distRoam < 110) {
        const zR = Math.max(250, (this.zone?.currentRadius || 1500) * 0.7);
        const rAng = Math.random() * Math.PI * 2;
        const rDist = Math.sqrt(Math.random()) * zR;
        ai.roamX = Math.max(420, Math.min(MAP_SIZE - 420, (this.zone?.x || MAP_SIZE / 2) + Math.cos(rAng) * rDist));
        ai.roamY = Math.max(420, Math.min(MAP_SIZE - 420, (this.zone?.y || MAP_SIZE / 2) + Math.sin(rAng) * rDist));
      }
      const rAng = Math.atan2(ai.roamY - bot.y, ai.roamX - bot.x);
      bot.movement = { x: Math.cos(rAng), y: Math.sin(rAng) };
      bot.angle = rAng;
    }
  }

  setTheme(themeId) {
    if (this.phase !== 'theme_select') return false;
    if (!SURVIVAL_THEMES[themeId]) return false;
    this.themeId = themeId;
    return true;
  }

  triggerThemeRoulette(autoStart = false) {
    if (this.phase !== 'theme_select') return false;
    const now = Date.now();
    const others = SURVIVAL_THEME_IDS.filter(id => id !== this.themeId);
    const pool = others.length > 0 && Math.random() < 0.8 ? others : SURVIVAL_THEME_IDS;
    this.rouletteTargetTheme = pool[Math.floor(Math.random() * pool.length)];
    this.rouletteAutoStart = Boolean(autoStart);
    this.rouletteStartedAt = now;
    this.phase = 'roulette';
    return true;
  }

  launchMatch(now = Date.now()) {
    if (this.phase === 'playing') return;
    this.phase = 'playing';
    this.startTime = now;
    this.lastTickTime = now;
    this.endTime = this.mode === 'deathmatch' ? now + this.matchDuration * 1000 : null;
    if (this.zone) {
      this.zone.nextPhaseTime = now + 18000;
    }
    this.nextAirdropTime = now + 17000;
    this.nextBombardmentTime = now + 26000;
    const dropIn = this.variant === 'survival3d';
    for (const p of Object.values(this.players)) {
      if (dropIn) {
        p.z = 520;
        p.isParachuting = true;
        p.parachuteStartTime = now;
        p.parachuteDuration = 3200;
        p.parachuteStartHeight = 520;
        p.invulnerableUntil = now + 4800;
      } else {
        p.invulnerableUntil = now + 3000;
      }
      if (p.botAi) {
        p.botAi.nextThinkAt = now + 600 + Math.random() * 500;
        p.botAi.stuckCheckAt = now + 1800;
      }
    }
  }

  tick(now = Date.now()) {
    if (this.isGameOver) {
      return { gameOver: true, leaderboard: this.leaderboard, state: this.getTickState() };
    }

    const events = this._pendingEvents || [];
    this._pendingEvents = [];

    // Wait in live 3D Theme Selection / Roulette preview before launching parachute drop!
    if (this.phase === 'theme_select') {
      this.lastTickTime = now;
      return { gameOver: false, state: this.getTickState(), events };
    }
    if (this.phase === 'roulette') {
      this.lastTickTime = now;
      if (now - this.rouletteStartedAt >= this.rouletteDuration) {
        this.themeId = this.rouletteTargetTheme || this.themeId;
        if (this.rouletteAutoStart) {
          this.launchMatch(now);
        } else {
          this.phase = 'theme_select';
        }
      }
      return { gameOver: false, state: this.getTickState(), events };
    }

    const dt = Math.min(0.08, Math.max(0.015, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;
    const dtScale = dt / 0.04; // Normalized to 25Hz baseline (40ms)
    this._dtScale = dtScale;
    this.tickCount++;

    // 1. Update Safe Zone, Airdrops, Bombardment & AI Bots
    this.updateZone(now);
    this.updateAirdrops(now, dt, events);
    this.updateBombardment(now, dt, events);
    this.updateBots(now);

    // Clean expired smoke clouds
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      if (now >= this.smokeClouds[i].expiresAt) {
        this.smokeClouds.splice(i, 1);
      }
    }

    // 2. Process Players Movement & State
    for (const p of Object.values(this.players)) {
      if (!p.isAlive) {
        if (this.mode === 'deathmatch' && p.respawnAt && now >= p.respawnAt) {
          const spawn = this.getSpawnPosition(Math.floor(Math.random() * 8), 8);
          p.x = spawn.x;
          p.y = spawn.y;
          p.hp = 100;
          p.vest = 0;
          p.vestLevel = 0;
          p.isAlive = true;
          p.respawnAt = null;
          if (this.variant === 'survival3d') {
            p.z = 360;
            p.isParachuting = true;
            p.parachuteStartTime = now;
            p.parachuteDuration = 2100;
            p.parachuteStartHeight = 360;
            p.invulnerableUntil = now + 3500;
          } else {
            p.invulnerableUntil = now + 2500;
          }
          p.weapons = {
            primary: null,
            secondary: null,
            melee: { ...WEAPONS.fists }
          };
          p.activeSlot = 'melee';
        }
        continue;
      }

      if (p.isPunching && now - p.lastShootTime > 140) {
        p.isPunching = false;
      }

      // Check if player is wading in a water pond OR Bosphorus Strait (dry when crossing bridges!)
      let inWater = false;
      for (const pond of this.ponds) {
        if (distance(p.x, p.y, pond.x, pond.y) < pond.radius) {
          inWater = true;
          break;
        }
      }
      if (!inWater && this.rivers && this.rivers.length && !this.isOnBridge(p.x, p.y)) {
        for (const rv of this.rivers) {
          if (p.x >= rv.x && p.x <= rv.x + rv.w && p.y >= rv.y && p.y <= rv.y + rv.h) {
            inWater = true;
            break;
          }
        }
      }

      if (inWater) {
        p.wetUntil = now + 4000; // Lingering wetness for 4 seconds after exiting water
      }
      const isWet = inWater || Boolean(p.wetUntil && now < p.wetUntil);
      p.inWater = inWater;
      p.isWet = isWet;

      // Deep water: 45% slow (0.55); Lingering wetness: 25% slow (0.75)
      let speedMultiplier = inWater ? 0.55 : (isWet ? 0.75 : 1.0);
      if (p.boost > 0) {
        speedMultiplier += (p.boost / 100) * 0.3; // up to +30% boost speed
        p.boost = Math.max(0, p.boost - 0.08 * dtScale);
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 0.06 * dtScale);
        }
      }

      // Electric 3D Scooter riding physics (Feature A)
      let activeScooter = null;
      if (p.scooterId && this.features.scooters) {
        activeScooter = this.scooters.find(s => s.id === p.scooterId && s.hp > 0);
        if (!activeScooter) {
          p.scooterId = null;
        } else {
          const onRoad = this.isOnRoad(p.x, p.y);
          speedMultiplier = onRoad ? 2.15 : 1.85;
          if (inWater) speedMultiplier *= 0.65;
          const isMoving = Math.abs(p.movement.x) > 0.05 || Math.abs(p.movement.y) > 0.05;
          if (p.isBoosting && isMoving && activeScooter.boost > 2) {
            speedMultiplier *= 1.32;
            activeScooter.boost = Math.max(0, activeScooter.boost - 1.65 * dtScale);
          } else {
            activeScooter.boost = Math.min(100, activeScooter.boost + 0.55 * dtScale);
          }
          if (isMoving) {
            activeScooter.angle = Math.atan2(p.movement.y, p.movement.x);
          }
        }
      }

      // Soft Parachute Drop-In Physics (Match Start / Respawn)
      let targetMoveX = 0;
      let targetMoveY = 0;
      if (p.isParachuting) {
        const elapsed = now - (p.parachuteStartTime || this.startTime);
        const dur = p.parachuteDuration || 3200;
        const t = Math.min(1, Math.max(0, elapsed / dur));
        // Gentle ease-out landing flare as boots approach the ground!
        const ease = 1 - Math.pow(1 - t, 2.2);
        const startH = p.parachuteStartHeight || 520;
        p.z = Math.max(0, startH * (1 - ease));
        // Allow gentle mid-air drift steering (~0.32x speed) so landing feels responsive yet right around spawn
        const driftSpeed = 6.8 * 0.32 * dtScale;
        targetMoveX = p.movement.x * driftSpeed;
        targetMoveY = p.movement.y * driftSpeed;
        if (t >= 1) {
          p.isParachuting = false;
          p.z = 0;
          this.resolveAllObstacleCollisions(p);
          events.push({ type: 'parachute_land', playerId: p.id, x: p.x, y: p.y });
        }
      } else {
        // Base agile speed (6.8 pixels per 40ms baseline tick, delta-time scaled)
        const botSpeedFactor = p.isBot
          ? (BOT_DIFFICULTY_PROFILES[p.botDifficulty || 'medium']?.speedFactor ?? 0.95)
          : 1.0;
        const moveSpeed = 6.8 * speedMultiplier * botSpeedFactor * dtScale;
        targetMoveX = p.movement.x * moveSpeed + (p.knockVx || 0) * dtScale;
        targetMoveY = p.movement.y * moveSpeed + (p.knockVy || 0) * dtScale;
        if (p.knockVx) p.knockVx *= Math.pow(0.82, dtScale);
        if (p.knockVy) p.knockVy *= Math.pow(0.82, dtScale);
        if (Math.abs(p.knockVx) < 0.15) p.knockVx = 0;
        if (Math.abs(p.knockVy) < 0.15) p.knockVy = 0;

        // Airborne Jump Pad / Impulse arc physics (Feature 2 & 5)
        if (p.airborne) {
          const elapsed = now - p.airborne.startTime;
          const frac = elapsed / Math.max(1, p.airborne.duration);
          if (frac >= 1) {
            p.z = 0;
            p.airborne = null;
            this.resolveAllObstacleCollisions(p);
          } else {
            p.z = Math.sin(frac * Math.PI) * p.airborne.peakHeight;
            targetMoveX += p.airborne.vx * dtScale;
            targetMoveY += p.airborne.vy * dtScale;
          }
        } else {
          p.z = 0;
        }
      }

      const flyingHigh = p.z > 52;

      // Axis-separated movement: First apply X, resolve collisions (fly OVER obstacles when high on jump pad!)
      p.x += targetMoveX;
      p.x = Math.max(p.radius + 8, Math.min(MAP_SIZE - p.radius - 8, p.x));
      if (!flyingHigh) this.resolveAllObstacleCollisions(p);

      // Next apply Y, resolve collisions
      p.y += targetMoveY;
      p.y = Math.max(p.radius + 8, Math.min(MAP_SIZE - p.radius - 8, p.y));
      if (!flyingHigh) this.resolveAllObstacleCollisions(p);

      // Sync scooter position & ramming knockback!
      if (activeScooter) {
        activeScooter.x = p.x;
        activeScooter.y = p.y;
        const speedNow = Math.hypot(targetMoveX, targetMoveY);
        if (speedNow > 8.5 && now - (activeScooter.lastRamAt || 0) > 750 && !flyingHigh) {
          for (const other of Object.values(this.players)) {
            if (other.id === p.id || !other.isAlive || now < other.invulnerableUntil) continue;
            if (distance(p.x, p.y, other.x, other.y) < p.radius + other.radius + 10) {
              activeScooter.lastRamAt = now;
              const ramAng = Math.atan2(other.y - p.y, other.x - p.x);
              other.knockVx = Math.cos(ramAng) * 16;
              other.knockVy = Math.sin(ramAng) * 16;
              this.damagePlayer(other, 18, p, 'scooter', events);
              events.push({ type: 'scooter_ram', x: other.x, y: other.y });
              break;
            }
          }
        }
      }

      // Jump Pad Trigger (Feature 2)
      if (this.features.jumpPads && !p.airborne && !p.isParachuting && now >= (p.jumpPadCooldownUntil || 0)) {
        for (const pad of this.jumpPads) {
          if (distance(p.x, p.y, pad.x, pad.y) <= pad.radius) {
            const hasDir = Math.abs(p.movement.x) > 0.05 || Math.abs(p.movement.y) > 0.05;
            const launchAng = hasDir ? Math.atan2(p.movement.y, p.movement.x) : p.angle;
            p.airborne = {
              startTime: now,
              duration: 920,
              vx: Math.cos(launchAng) * 16.5,
              vy: Math.sin(launchAng) * 16.5,
              peakHeight: 195
            };
            p.jumpPadCooldownUntil = now + 1350;
            events.push({ type: 'jump_pad', x: pad.x, y: pad.y, playerId: p.id });
            break;
          }
        }
      }

      // Clear expired emote
      if (p.activeEmote && now >= p.activeEmote.until) {
        p.activeEmote = null;
      }

      // Weapon reload completion
      const active = p.weapons[p.activeSlot];
      if (active && active.isReloading && now >= active.reloadEndTime) {
        const need = active.magSize - active.ammo;
        const avail = p.ammo[active.ammoType] || 0;
        const load = Math.min(need, avail);
        active.ammo += load;
        p.ammo[active.ammoType] -= load;
        active.isReloading = false;
      }

      // Healing progress
      if (p.healingItem && now >= p.healingUntil) {
        if (p.healingItem === 'bandage') {
          p.hp = Math.min(75, p.hp + 15);
          p.heals.bandage--;
        } else if (p.healingItem === 'medkit') {
          p.hp = 100;
          p.heals.medkit--;
        } else if (p.healingItem === 'soda') {
          p.boost = Math.min(100, p.boost + 50);
          p.heals.soda--;
        }
        p.healingItem = null;
      }

      // Safe Zone Damage (Alan Modu — disabled during Victory Lap so champion doesn't die celebrating!)
      if (this.mode === 'battle_royale' && !this.victoryPhase) {
        const distFromCenter = distance(p.x, p.y, this.zone.x, this.zone.y);
        if (distFromCenter > this.zone.currentRadius) {
          const dmg = (this.zone.damagePerSecond * dt);
          p.hp -= dmg;
          if (p.hp <= 0) {
            p.hp = 0;
            this.eliminatePlayer(p, null, 'gas', events);
          }
        }
      }

      // Weapon Firing (Disabled while riding scooter or parachuting!)
      if (p.isShooting && !p.scooterId && !p.isParachuting && active && !active.isReloading) {
        if (active.isMelee) {
          // Punch
          if (now - p.lastShootTime >= active.fireDelay) {
            p.lastShootTime = now;
            p.isPunching = true;
            p.lastMeleePunchHand *= -1;

            const punchDist = p.radius + active.range;
            const punchX = p.x + Math.cos(p.angle) * punchDist;
            const punchY = p.y + Math.sin(p.angle) * punchDist;

            // Punch other players
            for (const victim of Object.values(this.players)) {
              if (victim.id === p.id || !victim.isAlive) continue;
              if (now < victim.invulnerableUntil) continue;
              if (distance(punchX, punchY, victim.x, victim.y) <= victim.radius + 18) {
                this.damagePlayer(victim, active.damage, p, 'fists', events);
              }
            }

            // Punch crates
            for (let cIdx = this.obstacles.length - 1; cIdx >= 0; cIdx--) {
              const ob = this.obstacles[cIdx];
              if (ob.type === 'crate') {
                if (circleRectCollisionFast(punchX, punchY, 18, ob.x, ob.y, ob.w, ob.h)) {
                  ob.hp -= active.damage;
                  this.cratesDirty = true;
                  if (ob.hp <= 0) {
                    this.destroyCrate(ob);
                  }
                }
              }
            }

            // Punch barrels (triggers explosion!)
            for (let bIdx = this.circularObstacles.length - 1; bIdx >= 0; bIdx--) {
              const cob = this.circularObstacles[bIdx];
              if (cob.type === 'barrel') {
                if (distance(punchX, punchY, cob.x, cob.y) <= cob.radius + 18) {
                  cob.hp -= active.damage;
                  this.barrelsDirty = true;
                  if (cob.hp <= 0) {
                    this.destroyBarrel(cob, events);
                  }
                }
              }
            }

            events.push({ type: 'punch', playerId: p.id });
          }
        } else if (active.ammo > 0) {
          // Gunshot
          if (now - p.lastShootTime >= active.fireDelay) {
            p.lastShootTime = now;
            active.ammo--;

            for (let b = 0; b < active.bulletCount; b++) {
              const spreadAngle = (Math.random() - 0.5) * active.spread;
              const finalAngle = p.angle + spreadAngle;
              const spawnOffset = p.radius + active.length;
              this.bullets.push({
                id: Math.random().toString(36).substring(2, 9),
                shooterId: p.id,
                x: p.x + Math.cos(p.angle) * spawnOffset,
                y: p.y + Math.sin(p.angle) * spawnOffset,
                vx: Math.cos(finalAngle) * active.bulletSpeed,
                vy: Math.sin(finalAngle) * active.bulletSpeed,
                damage: active.damage,
                rangeLeft: active.range,
                weaponId: active.id,
                color: active.color || '#fbbf24',
                isExplosive: Boolean(active.isExplosive),
                blastRadius: active.blastRadius || 0
              });
            }

            events.push({ type: 'gunshot', weaponId: active.id, playerId: p.id });

            if (active.ammo <= 0) {
              this.reloadPlayerWeapon(p);
            }
          }
        } else {
          this.reloadPlayerWeapon(p);
        }
      }
    }

    // 3. Move & Resolve Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const stepX = b.vx * dtScale;
      const stepY = b.vy * dtScale;
      b.x += stepX;
      b.y += stepY;
      const stepDist = Math.sqrt(stepX * stepX + stepY * stepY);
      b.rangeLeft -= stepDist;

      let destroyed = false;

      if (b.x < 0 || b.x > MAP_SIZE || b.y < 0 || b.y > MAP_SIZE || b.rangeLeft <= 0) {
        destroyed = true;
      }

      // Check bullet hit on rectangular obstacles
      if (!destroyed) {
        for (const ob of this.obstacles) {
          if (b.x >= ob.x && b.x <= ob.x + ob.w && b.y >= ob.y && b.y <= ob.y + ob.h) {
            if (ob.type === 'container') {
              // Metal shipping container ricochet physics!
              b.ricochetCount = (b.ricochetCount || 0) + 1;
              b.hasRicocheted = true;

              if (b.ricochetCount > 3) {
                destroyed = true;
              } else {
                // Determine which face was hit based on previous position before tick step
                const prevX = b.x - b.vx;
                const prevY = b.y - b.vy;

                if (prevX <= ob.x) {
                  // Hit left face
                  b.vx = -Math.abs(b.vx);
                  b.x = ob.x - 2;
                } else if (prevX >= ob.x + ob.w) {
                  // Hit right face
                  b.vx = Math.abs(b.vx);
                  b.x = ob.x + ob.w + 2;
                } else if (prevY <= ob.y) {
                  // Hit top face
                  b.vy = -Math.abs(b.vy);
                  b.y = ob.y - 2;
                } else {
                  // Hit bottom face
                  b.vy = Math.abs(b.vy);
                  b.y = ob.y + ob.h + 2;
                }

                // Add slight acoustic deflection for authentic metal ricochet
                const deflection = (Math.random() - 0.5) * 0.12;
                const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy) * 0.94;
                const angle = Math.atan2(b.vy, b.vx) + deflection;
                b.vx = Math.cos(angle) * spd;
                b.vy = Math.sin(angle) * spd;

                events.push({
                  type: 'ricochet',
                  x: b.x,
                  y: b.y,
                  weaponId: b.weaponId
                });
              }
              break;
            } else {
              destroyed = true;
              if (ob.type === 'crate') {
                ob.hp -= b.damage;
                this.cratesDirty = true;
                if (ob.hp <= 0) {
                  this.destroyCrate(ob);
                }
              }
              break;
            }
          }
        }
      }

      // Check bullet hit on circular obstacles (Trees, Rocks, Barrels)
      if (!destroyed) {
        for (const cob of this.circularObstacles) {
          if (distance(b.x, b.y, cob.x, cob.y) <= cob.radius) {
            destroyed = true;
            if (cob.type === 'barrel') {
              cob.hp -= b.damage;
              this.barrelsDirty = true;
              if (cob.hp <= 0) {
                this.destroyBarrel(cob, events);
              }
            }
            break;
          }
        }
      }

      // Check bullet hit on players (if bullet ricocheted, it can hit the shooter themselves!)
      if (!destroyed) {
        for (const victim of Object.values(this.players)) {
          if (!b.hasRicocheted && victim.id === b.shooterId) continue;
          if (!victim.isAlive) continue;
          if (now < victim.invulnerableUntil) continue;

          if (distance(b.x, b.y, victim.x, victim.y) <= victim.radius) {
            destroyed = true;
            const shooter = this.players[b.shooterId];
            this.damagePlayer(victim, b.damage, shooter, b.weaponId, events);
            break;
          }
        }
      }

      // Check bullet hit on scooters (Feature A)
      if (!destroyed && this.features.scooters) {
        for (const sc of this.scooters) {
          if (sc.hp <= 0 || sc.riderId === b.shooterId) continue;
          if (distance(b.x, b.y, sc.x, sc.y) <= 24) {
            destroyed = true;
            sc.hp -= b.damage;
            if (sc.hp <= 0) {
              sc.hp = 0;
              if (sc.riderId && this.players[sc.riderId]) {
                this.dismountScooter(this.players[sc.riderId]);
              }
              this.explodeGrenadeAt(sc.x, sc.y, b.shooterId, 110, 65, events);
            }
            break;
          }
        }
      }

      if (destroyed) {
        if (b.isExplosive) {
          this.explodeGrenadeAt(b.x, b.y, b.shooterId, b.blastRadius || 145, b.damage || 105, events);
        }
        this.bullets.splice(i, 1);
      }
    }

    // 3b. Update Drifting Fog Clouds & Stealth (Includes Tactical Smoke Clouds!)
    for (const c of this.clouds) {
      c.x += c.vx * dtScale;
      c.y += c.vy * dtScale;
      if (c.x > MAP_SIZE + 350) c.x = -350;
      if (c.y > MAP_SIZE + 350) c.y = -350;
      if (c.x < -350) c.x = MAP_SIZE + 350;
      if (c.y < -350) c.y = MAP_SIZE + 350;
    }

    // Determine if each alive player is concealed inside a drifting cloud OR smoke cloud
    for (const p of Object.values(this.players)) {
      const inNaturalCloud = this.clouds.some(c => distance(p.x, p.y, c.x, c.y) <= c.radius * 0.95);
      const inSmoke = this.smokeClouds.some(sc => distance(p.x, p.y, sc.x, sc.y) <= sc.radius * 0.92);
      p.inCloud = p.isAlive && (inNaturalCloud || inSmoke);
    }

    // 3c. Update Thrown Grenades (Frag, Smoke & Impulse!)
    for (let i = this.thrownGrenades.length - 1; i >= 0; i--) {
      const g = this.thrownGrenades[i];

      if (g.landTime && now < g.landTime) {
        const flightDuration = Math.max(1, g.landTime - g.startTime);
        const t = Math.min(1, Math.max(0, (now - g.startTime) / flightDuration));
        g.x = g.startX + (g.targetX - g.startX) * t;
        g.y = g.startY + (g.targetY - g.startY) * t;
      } else {
        g.isLanded = true;
        if (g.targetX !== undefined) {
          g.x = g.targetX;
          g.y = g.targetY;
        }
      }

      if (now >= g.fuseEndTime) {
        if (g.kind === 'smoke') {
          this.smokeClouds.push({
            id: `smoke_${g.id}`,
            x: Math.round(g.x),
            y: Math.round(g.y),
            radius: g.radius || 185,
            createdAt: now,
            expiresAt: now + 13000
          });
          events.push({ type: 'smoke_pop', x: g.x, y: g.y, radius: g.radius || 185 });
        } else if (g.kind === 'impulse') {
          this.applyImpulseExplosion(g.x, g.y, g.radius || 175, events);
        } else {
          this.explodeGrenadeAt(g.x, g.y, g.shooterId, g.radius || 130, g.damage || 100, events);
        }
        this.thrownGrenades.splice(i, 1);
      }
    }

    // Clean broken obstacles & exploded barrels
    this.obstacles = this.obstacles.filter(ob => ob.hp > 0);
    this.circularObstacles = this.circularObstacles.filter(cob => cob.hp > 0);

    // 4. Check End Game Conditions (with 4.8s Victory Lap Celebration in Battle Royale!)
    if (this.mode === 'battle_royale') {
      const allList = Object.values(this.players);
      const aliveList = allList.filter(p => p.isAlive);

      if (this.victoryPhase) {
        if (now >= this.victoryPhase.endsAt) {
          this.isGameOver = true;
          this.leaderboard = this.buildLeaderboard();
        }
      } else if (allList.length > 1 && aliveList.length <= 1) {
        const champ = aliveList[0] || null;
        this.victoryPhase = {
          winnerId: champ?.id || null,
          winnerName: champ?.name || 'Şampiyon',
          winnerAvatar: champ?.avatar || '🏆',
          startedAt: now,
          endsAt: now + 4800
        };
        events.push({
          type: 'victory_lap',
          winnerId: champ?.id || null,
          winnerName: champ?.name || 'Şampiyon',
          x: champ?.x || MAP_SIZE / 2,
          y: champ?.y || MAP_SIZE / 2
        });
      } else if (allList.length === 1 && aliveList.length === 0) {
        this.isGameOver = true;
        this.leaderboard = this.buildLeaderboard();
      }
    } else if (this.mode === 'deathmatch') {
      if (this.endTime && now >= this.endTime) {
        this.isGameOver = true;
        this.leaderboard = this.buildLeaderboard();
      }
    }

    return {
      gameOver: this.isGameOver,
      leaderboard: this.leaderboard,
      state: this.getTickState(),
      events
    };
  }

  resolveAllObstacleCollisions(p) {
    // Run 2 relaxation passes so corner collisions (wall + wall or crate + wall) resolve cleanly without wedging
    for (let pass = 0; pass < 2; pass++) {
      let collided = false;

      // Resolve Rectangular Obstacles (Walls, Stone Buildings, Containers, Crates)
      for (const ob of this.obstacles) {
        if (ob.type === 'crate') {
          const hpRatio = Math.max(0.15, Math.min(1, (ob.hp / (ob.maxHp || 60))));
          const scale = 0.55 + 0.45 * hpRatio;
          const curW = ob.w * scale;
          const curH = ob.h * scale;
          const curX = ob.x + (ob.w - curW) / 2;
          const curY = ob.y + (ob.h - curH) / 2;
          if (resolveCircleRectCollision(p, curX, curY, curW, curH)) collided = true;
        } else {
          if (resolveCircleRectCollision(p, ob.x, ob.y, ob.w, ob.h)) collided = true;
        }
      }

      // Resolve Circular Obstacles (Trees, Rocks, Barrels)
      for (const cob of this.circularObstacles) {
        if (resolveCircleCircleCollision(p, cob.x, cob.y, cob.radius)) collided = true;
      }

      if (!collided) break;
    }
  }

  explodeGrenadeAt(x, y, shooterId, radius = 130, maxDamage = 100, events = []) {
    events.push({
      type: 'explosion',
      x,
      y,
      radius,
      isGrenade: true
    });

    const shooter = this.players[shooterId];

    // Damage all players within explosion radius with distance falloff
    for (const victim of Object.values(this.players)) {
      if (!victim.isAlive) continue;
      const d = distance(x, y, victim.x, victim.y);
      if (d <= radius) {
        const falloff = 1 - (d / radius);
        // Falloff from 100% at center to 25% at outer edge
        const dmg = Math.round(maxDamage * (0.25 + 0.75 * falloff));
        this.damagePlayer(victim, dmg, shooter, 'grenade', events);
      }
    }

    // Damage breakable wooden crates within blast radius (reverse iteration for safe splice)
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (ob.type === 'crate') {
        const cx = ob.x + ob.w / 2;
        const cy = ob.y + ob.h / 2;
        if (distance(x, y, cx, cy) <= radius) {
          ob.hp -= 70;
          this.cratesDirty = true;
          if (ob.hp <= 0) {
            this.destroyCrate(ob);
          }
        }
      }
    }

    // Detonate explosive red barrels within blast radius (chain explosions!)
    for (let i = this.circularObstacles.length - 1; i >= 0; i--) {
      const cob = this.circularObstacles[i];
      if (cob.type === 'barrel') {
        if (distance(x, y, cob.x, cob.y) <= radius) {
          cob.hp = 0;
          this.barrelsDirty = true;
          this.destroyBarrel(cob, events);
        }
      }
    }
  }

  damagePlayer(victim, rawDmg, shooter, weaponId, events) {
    let finalDmg = rawDmg;

    // Helmet damage reduction
    if (victim.helmetLevel > 0 && HELMETS[victim.helmetLevel]) {
      finalDmg *= (1 - HELMETS[victim.helmetLevel].reduction);
    }

    // Vest armor damage absorption
    if (victim.vestLevel > 0 && victim.vest > 0 && ARMORS[victim.vestLevel]) {
      const red = ARMORS[victim.vestLevel].reduction;
      const absorbed = rawDmg * red;
      victim.vest = Math.max(0, victim.vest - absorbed);
      finalDmg -= absorbed;
    }

    victim.hp -= finalDmg;

    if (shooter) {
      shooter.damageDealt = (shooter.damageDealt || 0) + Math.round(finalDmg);
    }

    events.push({
      type: 'hit',
      victimId: victim.id,
      damage: Math.round(finalDmg),
      x: victim.x,
      y: victim.y
    });

    if (victim.hp <= 0) {
      victim.hp = 0;
      this.eliminatePlayer(victim, shooter, weaponId, events);
    }
  }

  eliminatePlayer(victim, killer, weaponId, events) {
    victim.isAlive = false;
    this.dismountScooter(victim);
    this.eliminationCounter = (this.eliminationCounter || 0) + 1;
    victim.eliminationOrder = this.eliminationCounter;

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
    }

    if (victim.weapons.primary && !victim.weapons.primary.isMelee) {
      this.spawnLoot({
        x: victim.x + (Math.random() * 30 - 15),
        y: victim.y + (Math.random() * 30 - 15),
        type: 'weapon',
        itemKey: victim.weapons.primary.id,
        name: victim.weapons.primary.name,
        icon: victim.weapons.primary.icon,
        ammo: victim.weapons.primary.ammo
      });
    }

    if (victim.weapons.secondary && !victim.weapons.secondary.isMelee) {
      this.spawnLoot({
        x: victim.x + (Math.random() * 30 - 15),
        y: victim.y + (Math.random() * 30 - 15),
        type: 'weapon',
        itemKey: victim.weapons.secondary.id,
        name: victim.weapons.secondary.name,
        icon: victim.weapons.secondary.icon,
        ammo: victim.weapons.secondary.ammo
      });
    }

    if (victim.vestLevel > 0 && ARMORS[victim.vestLevel]) {
      this.spawnLoot({
        x: victim.x + (Math.random() * 30 - 15),
        y: victim.y + (Math.random() * 30 - 15),
        type: 'vest',
        level: victim.vestLevel,
        name: ARMORS[victim.vestLevel].name,
        icon: ARMORS[victim.vestLevel].icon,
        maxVest: ARMORS[victim.vestLevel].maxVest,
        currentVest: victim.vest
      });
    }

    if (victim.helmetLevel > 0 && HELMETS[victim.helmetLevel]) {
      this.spawnLoot({
        x: victim.x + (Math.random() * 30 - 15),
        y: victim.y + (Math.random() * 30 - 15),
        type: 'helmet',
        level: victim.helmetLevel,
        name: HELMETS[victim.helmetLevel].name,
        icon: HELMETS[victim.helmetLevel].icon,
        bonusHp: HELMETS[victim.helmetLevel].bonusHp
      });
    }

    if (victim.scope && victim.scope !== '1x') {
      this.spawnLoot({
        x: victim.x,
        y: victim.y,
        type: 'scope',
        itemKey: victim.scope,
        name: SCOPES[victim.scope].name,
        icon: '🔭'
      });
    }

    if (this.mode === 'deathmatch') {
      victim.respawnAt = Date.now() + 3000;
    }

    events.push({
      type: 'kill',
      victimId: victim.id,
      victimName: victim.name,
      killerId: killer ? killer.id : null,
      killerName: killer ? killer.name : (weaponId === 'gas' ? 'Kızıl Gaz Alanı' : (weaponId === 'explosion' ? 'Patlama' : 'Bilinmeyen')),
      weaponId
    });
  }

  buildLeaderboard() {
    const list = Object.values(this.players).map(p => ({
      playerId: p.id,
      name: p.name,
      avatar: p.avatar,
      isBot: Boolean(p.isBot),
      kills: p.kills,
      damageDealt: p.damageDealt || 0,
      isAlive: p.isAlive,
      eliminationOrder: p.eliminationOrder || 0,
      scope: p.scope
    }));

    if (this.mode === 'deathmatch') {
      list.sort((a, b) => b.kills !== a.kills ? b.kills - a.kills : b.damageDealt - a.damageDealt);
    } else {
      list.sort((a, b) => {
        if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
        // Last eliminated gets 2nd place, second-to-last gets 3rd, etc.!
        if (b.eliminationOrder !== a.eliminationOrder) return b.eliminationOrder - a.eliminationOrder;
        if (b.kills !== a.kills) return b.kills - a.kills;
        return b.damageDealt - a.damageDealt;
      });
    }

    return list.map((item, idx) => ({
      ...item,
      rank: idx + 1,
      isWinner: idx === 0
    }));
  }

  serializeWeapon(w) {
    if (!w) return null;
    return {
      id: w.id,
      name: w.name,
      icon: w.icon,
      ammo: w.ammo,
      magSize: w.magSize,
      ammoType: w.ammoType,
      isMelee: Boolean(w.isMelee),
      isReloading: Boolean(w.isReloading),
      reloadEndTime: w.reloadEndTime || 0,
      reloadTime: w.reloadTime || 0,
      length: w.length || 24
    };
  }

  getStaticMap() {
    return {
      sessionId: this.sessionId,
      mode: this.mode,
      mapSize: this.mapSize,
      features: this.features,
      staticObstacles: this.obstacles.filter(ob => ob.type !== 'crate'),
      staticCircular: this.circularObstacles.filter(cob => cob.type !== 'barrel'),
      bushes: this.bushes,
      ponds: this.ponds,
      biomes: this.biomes,
      roads: this.roads,
      jumpPads: this.jumpPads,
      landmarks: this.landmarks,
      rivers: this.rivers,
      bridges: this.bridges,
      crates: this.obstacles.filter(ob => ob.type === 'crate'),
      barrels: this.circularObstacles.filter(cob => cob.type === 'barrel'),
      loot: this.loot
    };
  }

  getTickState(forceAll = false) {
    const now = Date.now();
    const isShrinking = Boolean(this.zone?.isShrinking);
    const timeUntilNext = isShrinking
      ? Math.max(0, Math.ceil(((this.zone.shrinkStartTime + this.zone.shrinkDuration) - now) / 1000))
      : (this.zone?.nextPhaseTime ? Math.max(0, Math.ceil((this.zone.nextPhaseTime - now) / 1000)) : 0);

    // Periodic safety sync every 75 ticks (~3s) or immediately when mutated
    const periodicSync = forceAll || this.tickCount <= 1 || (this.tickCount % 75 === 0);

    const payload = {
      sessionId: this.sessionId,
      phase: this.phase || 'playing',
      themeId: this.themeId || 'forest',
      rouletteTargetTheme: this.rouletteTargetTheme,
      rouletteStartedAt: this.phase === 'roulette' ? this.rouletteStartedAt : 0,
      rouletteDuration: this.rouletteDuration,
      mode: this.mode,
      mapSize: this.mapSize,
      features: this.features,
      victoryPhase: this.victoryPhase ? {
        winnerId: this.victoryPhase.winnerId,
        winnerName: this.victoryPhase.winnerName,
        winnerAvatar: this.victoryPhase.winnerAvatar,
        remainingMs: Math.max(0, this.victoryPhase.endsAt - now)
      } : null,
      zone: this.zone ? {
        x: Math.round(this.zone.x),
        y: Math.round(this.zone.y),
        targetX: Math.round(this.zone.targetX ?? this.zone.x),
        targetY: Math.round(this.zone.targetY ?? this.zone.y),
        currentRadius: Math.round(this.zone.currentRadius * 10) / 10,
        targetRadius: Math.round(this.zone.targetRadius * 10) / 10,
        phase: this.zone.phase,
        isShrinking,
        timeUntilNext
      } : null,
      timeLeft: this.endTime ? Math.max(0, Math.ceil((this.endTime - now) / 1000)) : null,
      scooters: this.features.scooters ? this.scooters.filter(s => s.hp > 0).map(s => ({
        id: s.id,
        x: Math.round(s.x * 10) / 10,
        y: Math.round(s.y * 10) / 10,
        angle: Math.round(s.angle * 100) / 100,
        hp: Math.round(s.hp),
        maxHp: s.maxHp,
        boost: Math.round(s.boost),
        riderId: s.riderId,
        color: s.color
      })) : [],
      airdrops: this.features.airdrops ? this.airdrops.map(a => ({
        id: a.id,
        x: a.x,
        y: a.y,
        z: Math.round(a.z),
        landed: a.landed,
        opened: a.opened
      })) : [],
      smokeClouds: this.smokeClouds.map(sc => ({
        id: sc.id,
        x: sc.x,
        y: sc.y,
        radius: sc.radius,
        remainingMs: Math.max(0, sc.expiresAt - now)
      })),
      bombardment: this.bombardment ? {
        id: this.bombardment.id,
        x: this.bombardment.x,
        y: this.bombardment.y,
        radius: this.bombardment.radius,
        state: this.bombardment.state,
        warnRemainingMs: Math.max(0, this.bombardment.warnEndTime - now),
        shells: this.bombardment.shells.map(sh => ({
          id: sh.id,
          x: sh.x,
          y: sh.y,
          z: Math.round(sh.z),
          impactRadius: sh.impactRadius
        }))
      } : null,
      bullets: this.bullets.map(b => ({
        x: Math.round(b.x * 10) / 10,
        y: Math.round(b.y * 10) / 10,
        vx: Math.round(b.vx * 10) / 10,
        vy: Math.round(b.vy * 10) / 10,
        color: b.color,
        weaponId: b.weaponId,
        isExplosive: Boolean(b.isExplosive),
        hasRicocheted: Boolean(b.hasRicocheted)
      })),
      clouds: this.clouds.map(c => ({
        id: c.id,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        radius: c.radius
      })),
      thrownGrenades: this.thrownGrenades.map(g => ({
        id: g.id,
        kind: g.kind || 'frag',
        x: Math.round(g.x * 10) / 10,
        y: Math.round(g.y * 10) / 10,
        startTime: g.startTime,
        landTime: g.landTime,
        fuseEndTime: g.fuseEndTime,
        radius: g.radius,
        isLanded: Boolean(g.isLanded)
      })),
      players: Object.values(this.players).map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        hat: p.hat || 'none',
        isBot: Boolean(p.isBot),
        botDifficulty: p.botDifficulty || null,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        z: Math.round((p.z || 0) * 10) / 10,
        isParachuting: Boolean(p.isParachuting),
        radius: p.radius,
        angle: Math.round(p.angle * 1000) / 1000,
        hp: Math.round(p.hp * 10) / 10,
        maxHp: p.maxHp,
        vest: Math.round(p.vest * 10) / 10,
        vestLevel: p.vestLevel,
        helmetLevel: p.helmetLevel,
        boost: Math.round(p.boost * 10) / 10,
        scope: p.scope,
        activeSlot: p.activeSlot,
        weapons: {
          primary: this.serializeWeapon(p.weapons.primary),
          secondary: this.serializeWeapon(p.weapons.secondary),
          melee: this.serializeWeapon(p.weapons.melee)
        },
        grenades: p.grenades || 0,
        smokeGrenades: p.smokeGrenades || 0,
        impulseGrenades: p.impulseGrenades || 0,
        scooterId: p.scooterId || null,
        activeEmote: p.activeEmote && now < p.activeEmote.until ? {
          id: p.activeEmote.id,
          icon: p.activeEmote.icon,
          label: p.activeEmote.label
        } : null,
        ammo: p.ammo,
        heals: p.heals,
        kills: p.kills,
        damageDealt: p.damageDealt,
        isAlive: p.isAlive,
        isShooting: Boolean(p.isShooting),
        isPunching: Boolean(p.isPunching),
        lastMeleePunchHand: p.lastMeleePunchHand,
        isInvulnerable: now < p.invulnerableUntil,
        isRespawning: Boolean(p.respawnAt),
        healingItem: p.healingItem,
        healingUntil: p.healingUntil,
        healingTotal: p.healingTotal || 0,
        isWet: Boolean(p.isWet),
        inWater: Boolean(p.inWater),
        inCloud: Boolean(p.inCloud)
      })),
      isGameOver: this.isGameOver
    };

    if (this.cratesDirty || periodicSync) {
      payload.crates = this.obstacles.filter(ob => ob.type === 'crate');
      this.cratesDirty = false;
    }
    if (this.barrelsDirty || periodicSync) {
      payload.barrels = this.circularObstacles.filter(cob => cob.type === 'barrel');
      this.barrelsDirty = false;
    }
    if (this.lootDirty || periodicSync) {
      payload.loot = this.loot;
      this.lootDirty = false;
    }

    return payload;
  }

  getState() {
    return {
      ...this.getStaticMap(),
      ...this.getTickState(true),
      obstacles: this.obstacles,
      circularObstacles: this.circularObstacles
    };
  }
}

function circleRectCollisionFast(cx, cy, radius, rx, ry, rw, rh) {
  const testX = Math.max(rx, Math.min(cx, rx + rw));
  const testY = Math.max(ry, Math.min(cy, ry + rh));
  const distX = cx - testX;
  const distY = cy - testY;
  return (distX * distX + distY * distY) < (radius * radius);
}
