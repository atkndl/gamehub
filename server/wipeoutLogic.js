/**
 * Wipeout 3D — Fall Guys / Wipeout Style Multiplayer 3D Obstacle Course Engine
 * Modular maps, 4 visual themes, checkpoints (fall & continue!), sabotage skills & AI runners.
 */

export const WIPEOUT_THEMES = {
  carnival: {
    id: 'carnival',
    name: 'Parti Stadyumu',
    icon: '🍬',
    subtitle: 'Renkli oyuncak stadyumu, balonlar & güneşli gökyüzü',
    accent: '#ec4899',
    bgClass: 'from-sky-400 via-pink-400 to-amber-300'
  },
  synthwave: {
    id: 'synthwave',
    name: 'Neon Siber',
    icon: '🌆',
    subtitle: 'Retro gün batımı, mor dağlar & parlayan neon ızgara',
    accent: '#22d3ee',
    bgClass: 'from-fuchsia-700 via-purple-900 to-cyan-600'
  },
  voxel: {
    id: 'voxel',
    name: 'Voxel Piksel',
    icon: '🧱',
    subtitle: 'Küp bulutlar, gökkuşağı bloklar & piksel karakterler',
    accent: '#f59e0b',
    bgClass: 'from-cyan-400 via-emerald-400 to-amber-400'
  },
  cardboard: {
    id: 'cardboard',
    name: 'Karton Origami',
    icon: '📦',
    subtitle: 'Oluklu karton, koli bandı, origami rüzgar gülleri',
    accent: '#d97706',
    bgClass: 'from-amber-200 via-orange-200 to-sky-200'
  }
};

export const WIPEOUT_THEME_IDS = Object.keys(WIPEOUT_THEMES);

export const WIPEOUT_MAPS = {
  mega_parkur: {
    id: 'mega_parkur',
    name: 'Mega Çılgın Parkur',
    icon: '🎢',
    length: 310,
    description: 'Yaylı zıplama pedleri, dönen süpürücüler, kırılan karolar, dev sarkaçlar, itici pistonlar, döner diskler ve yuvarlanan silindirler!'
  }
};

export const WIPEOUT_SKILLS = {
  push: {
    id: 'push',
    name: 'Şok İtme',
    icon: '🥊',
    color: '#f97316',
    desc: 'Yakındaki rakipleri uçur!'
  },
  freeze: {
    id: 'freeze',
    name: 'Buz Dondur',
    icon: '❄️',
    color: '#38bdf8',
    desc: 'En yakın rakibi 3.5 sn dondur!'
  },
  banana: {
    id: 'banana',
    name: 'Muz Tuzağı',
    icon: '🍌',
    color: '#facc15',
    desc: 'Arkana kaygan muz bırak!'
  },
  turbo: {
    id: 'turbo',
    name: 'Turbo Roket',
    icon: '⚡',
    color: '#a855f7',
    desc: '3 sn süper hız + yüksek zıplama!'
  }
};

const SKILL_KEYS = Object.keys(WIPEOUT_SKILLS);

const RUNNER_COLORS = [
  '#38bdf8', '#f43f5e', '#facc15', '#4ade80',
  '#c084fc', '#fb923c', '#2dd4bf', '#f472b6',
  '#818cf8', '#a3e635', '#fb7185', '#60a5fa'
];

const WIPEOUT_BOT_NAMES = [
  { name: 'Zıpzıp Tilki', avatar: '🦊' },
  { name: 'Takla Panda', avatar: '🐼' },
  { name: 'Turbo Kaplan', avatar: '🐯' },
  { name: 'Uçan Penguen', avatar: '🐧' },
  { name: 'Pofuduk Ayı', avatar: '🐻' },
  { name: 'Hızlı Tavşan', avatar: '🐰' },
  { name: 'Şanslı Kedi', avatar: '🐱' },
  { name: 'Kral Aslan', avatar: '🦁' }
];

function buildMegaParkur() {
  // Static solid platforms: { id, x, y, z, w, h, d, colorIdx, kind, slopeZ? }
  // x, z are center coordinates; top surface is y (for flat), or linearly interpolated for ramps!
  const platforms = [
    // Start Deck (z: +10 to -18)
    { id: 'p_start', x: 0, y: 0, z: -4, w: 22, h: 3, d: 28, colorIdx: 0, kind: 'start' },

    // Section 1: Twin Bounce Islands + Elevated Landing
    { id: 'p_s1_left', x: -6.5, y: 0.5, z: -26, w: 7.5, h: 3, d: 11, colorIdx: 1, kind: 'pad' },
    { id: 'p_s1_right', x: 6.5, y: 0.5, z: -26, w: 7.5, h: 3, d: 11, colorIdx: 2, kind: 'pad' },
    { id: 'p_s1_mid', x: 0, y: 2.2, z: -42, w: 12, h: 3, d: 12, colorIdx: 3, kind: 'pad' },

    // Checkpoint 1 (z: -54 to -68)
    { id: 'p_cp1', x: 0, y: 4, z: -61, w: 20, h: 3, d: 14, colorIdx: 0, kind: 'checkpoint', cpIndex: 1 },

    // Section 2: Spinning Sweeper Arena (z: -68 to -114)
    { id: 'p_s2_main', x: 0, y: 4, z: -91, w: 17, h: 3, d: 46, colorIdx: 1, kind: 'arena' },

    // Checkpoint 2 (z: -114 to -126)
    { id: 'p_cp2', x: 0, y: 4, z: -120, w: 20, h: 3, d: 12, colorIdx: 0, kind: 'checkpoint', cpIndex: 2 },

    // Section 3: Crumbling Tiles Gap (z: -126 to -162) -> Tiles live in `breakTiles`!

    // Checkpoint 3 (z: -162 to -174)
    { id: 'p_cp3', x: 0, y: 4, z: -168, w: 20, h: 3, d: 12, colorIdx: 0, kind: 'checkpoint', cpIndex: 3 },

    // Section 4: Swinging Pendulums & Wall Pushers Bridge (z: -174 to -222)
    { id: 'p_s4_bridge', x: 0, y: 4, z: -198, w: 11.5, h: 3, d: 48, colorIdx: 2, kind: 'bridge' },

    // Checkpoint 4 (z: -222 to -234)
    { id: 'p_cp4', x: 0, y: 4, z: -228, w: 20, h: 3, d: 12, colorIdx: 0, kind: 'checkpoint', cpIndex: 4 },

    // Section 5: Rotating Turntables (z: -234 to -272) -> Circular discs live in `turntables`!

    // Section 6: Rolling Barrels Uphill Ramp (z: -272 to -302, climbs y: 4.5 -> 11.5)
    { id: 'p_s6_ramp', x: 0, y: 4.5, yEnd: 11.5, z: -287, w: 16, h: 3, d: 30, colorIdx: 3, kind: 'ramp' },

    // Finish Podium Platform (z: -302 to -324, y: 11.5)
    { id: 'p_finish', x: 0, y: 11.5, z: -313, w: 22, h: 3.5, d: 22, colorIdx: 0, kind: 'finish' }
  ];

  // Checkpoints (idx 0 = start)
  const checkpoints = [
    { index: 0, x: 0, y: 0, z: 3, triggerZ: 10 },
    { index: 1, x: 0, y: 4, z: -61, triggerZ: -55 },
    { index: 2, x: 0, y: 4, z: -120, triggerZ: -114 },
    { index: 3, x: 0, y: 4, z: -168, triggerZ: -162 },
    { index: 4, x: 0, y: 4, z: -228, triggerZ: -222 }
  ];

  // Bouncy Star / Spring Pads
  const bouncePads = [
    { id: 'bp_1', x: -6.5, y: 0.65, z: -28, radius: 2.6, boostVy: 19.5, boostVz: -13 },
    { id: 'bp_2', x: 6.5, y: 0.65, z: -28, radius: 2.6, boostVy: 19.5, boostVz: -13 },
    { id: 'bp_3', x: 0, y: 2.35, z: -45, radius: 2.9, boostVy: 19.5, boostVz: -12.5 },
    // Fun shortcut spring right before finish ramp!
    { id: 'bp_4', x: 0, y: 4.15, z: -171, radius: 2.2, boostVy: 15.5, boostVz: -8 }
  ];

  // Spinning Sweeper Bars (Jump over or get knocked!)
  const sweepers = [
    { id: 'sw_1', x: 0, y: 5.1, z: -82, length: 8.2, speed: 1.75, phase: 0 },
    { id: 'sw_2', x: 0, y: 5.1, z: -100, length: 8.2, speed: -2.05, phase: 1.6 }
  ];

  // Crumbling / Breaking Tiles (4 cols x 6 rows across z: -129 to -159)
  const breakTiles = [];
  const cols = 4;
  const rows = 6;
  const tileW = 4.2;
  const tileD = 5.4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = (c - (cols - 1) / 2) * (tileW + 0.45);
      const tz = -129.2 - r * (tileD + 0.5);
      breakTiles.push({
        id: `bt_${r}_${c}`,
        x: tx,
        y: 4,
        z: tz,
        w: tileW,
        d: tileD,
        state: 'solid', // 'solid' | 'shaking' | 'broken'
        stateUntil: 0
      });
    }
  }

  // Swinging Giant Pendulums across the Section 4 narrow bridge!
  const pendulums = [
    { id: 'pd_1', x: 0, pivotY: 16.5, z: -183, armLen: 10.8, maxAngle: 0.78, speed: 2.1, phase: 0, ballRadius: 2.2 },
    { id: 'pd_2', x: 0, pivotY: 16.5, z: -198, armLen: 10.8, maxAngle: 0.82, speed: 2.35, phase: Math.PI, ballRadius: 2.2 },
    { id: 'pd_3', x: 0, pivotY: 16.5, z: -212, armLen: 10.8, maxAngle: 0.78, speed: 2.5, phase: 1.4, ballRadius: 2.2 }
  ];

  // Rhythmic Wall Punchers on Section 4 bridge edges
  const pushers = [
    { id: 'pu_1', side: -1, baseX: -6.2, y: 5.4, z: -190.5, width: 3.4, depth: 4.0, reach: 5.6, speed: 2.4, phase: 0 },
    { id: 'pu_2', side: 1, baseX: 6.2, y: 5.4, z: -205.5, width: 3.4, depth: 4.0, reach: 5.6, speed: 2.4, phase: Math.PI }
  ];

  // Rotating Turntable Discs (Section 5: z = -242, -254, -266)
  const turntables = [
    { id: 'tt_1', x: -2.2, y: 4.2, z: -241.5, radius: 7.4, speed: 1.15 },
    { id: 'tt_2', x: 2.6, y: 4.4, z: -253.5, radius: 7.4, speed: -1.35 },
    { id: 'tt_3', x: -1.5, y: 4.5, z: -265.2, radius: 7.4, speed: 1.25 }
  ];

  // Rolling Giant Cylinders / Boulders tumbling down Section 6 Ramp!
  const rollers = [
    { id: 'rl_1', laneX: -4.2, zStart: -301, zEnd: -273, speed: 13.5, radius: 2.0, width: 4.4, phase: 0 },
    { id: 'rl_2', laneX: 4.2, zStart: -301, zEnd: -273, speed: 14.5, radius: 2.0, width: 4.4, phase: 0.5 },
    { id: 'rl_3', laneX: 0, zStart: -301, zEnd: -273, speed: 16.0, radius: 2.1, width: 4.4, phase: 0.25 }
  ];

  // Mystery Skill Boxes (?) scattered along the course!
  const skillBoxes = [
    { id: 'sk_1', x: 0, y: 3.5, z: -40, active: true, respawnAt: 0 },
    { id: 'sk_2', x: -5.5, y: 5.3, z: -90, active: true, respawnAt: 0 },
    { id: 'sk_3', x: 5.5, y: 5.3, z: -92, active: true, respawnAt: 0 },
    { id: 'sk_4', x: 0, y: 5.3, z: -168, active: true, respawnAt: 0 },
    { id: 'sk_5', x: -4.5, y: 5.3, z: -228, active: true, respawnAt: 0 },
    { id: 'sk_6', x: 4.5, y: 5.3, z: -228, active: true, respawnAt: 0 },
    { id: 'sk_7', x: 0, y: 8.6, z: -284, active: true, respawnAt: 0 }
  ];

  return {
    platforms,
    checkpoints,
    bouncePads,
    sweepers,
    breakTiles,
    pendulums,
    pushers,
    turntables,
    rollers,
    skillBoxes,
    finishZ: -305.5,
    finishY: 11.5
  };
}

export class WipeoutSession {
  constructor(roomCode, playersList, config = {}) {
    this.sessionId = `${roomCode}_wo_${Date.now()}`;
    this.roomCode = roomCode;
    this.mapId = WIPEOUT_MAPS[config.mapId] ? config.mapId : 'mega_parkur';
    this.themeId = WIPEOUT_THEMES[config.themeId] ? config.themeId : 'carnival';
    this.botCount = Math.max(0, Math.min(8, Number(config.botCount ?? 4) || 0));

    // Phases: 'setup' -> ('roulette') -> 'countdown' -> 'racing' -> 'finished'
    this.phase = config.startImmediately ? 'countdown' : 'setup';
    this.phaseStartedAt = Date.now();
    this.rouletteTargetTheme = null;
    this.rouletteDuration = 2600;
    this.rouletteAutoStart = false;
    this.countdownDuration = 3000;
    this.raceStartedAt = 0;
    this.finishGraceUntil = 0;
    this.isGameOver = false;
    this.winner = null;
    this.standings = [];

    this.humanPlayers = Array.from(playersList || []);
    this.lastTickTime = Date.now();
    this.simTime = 0;
    this._pendingEvents = [];

    this.buildCourseAndRunners();
  }

  buildCourseAndRunners() {
    const course = buildMegaParkur();
    this.platforms = course.platforms;
    this.checkpoints = course.checkpoints;
    this.bouncePads = course.bouncePads;
    this.sweepers = course.sweepers;
    this.breakTiles = course.breakTiles;
    this.pendulums = course.pendulums;
    this.pushers = course.pushers;
    this.turntables = course.turntables;
    this.rollers = course.rollers;
    this.skillBoxes = course.skillBoxes;
    this.finishZ = course.finishZ;
    this.finishY = course.finishY;
    this.bananaTraps = [];

    this.players = {};
    const allEntrants = [...this.humanPlayers];
    const shuffledBots = [...WIPEOUT_BOT_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < this.botCount; i++) {
      const bp = shuffledBots[i % shuffledBots.length];
      allEntrants.push({
        id: `wbot_${i + 1}`,
        name: bp.name,
        avatar: bp.avatar,
        isBot: true
      });
    }

    const cols = Math.min(6, Math.max(1, allEntrants.length));
    allEntrants.forEach((p, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const sx = (col - (cols - 1) / 2) * 3.0;
      const sz = 4 + row * 3.2;

      this.players[p.id] = {
        id: p.id,
        name: p.name || `Oyuncu ${idx + 1}`,
        avatar: p.avatar || '🏃',
        color: RUNNER_COLORS[idx % RUNNER_COLORS.length],
        isBot: Boolean(p.isBot),
        x: sx,
        y: 0.05,
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: Math.PI, // Facing -Z (forward toward FINISH!)
        grounded: true,
        checkpointIndex: 0,
        checkpointX: sx,
        checkpointY: 0.2,
        checkpointZ: sz,
        finished: false,
        finishOrder: 0,
        finishTimeMs: 0,
        falls: 0,
        skill: null, // 'push' | 'freeze' | 'banana' | 'turbo'
        slowedUntil: 0,
        turboUntil: 0,
        stunnedUntil: 0,
        invulnUntil: 0,
        jumpBufferedUntil: 0,
        coyoteUntil: 0,
        input: { mx: 0, mz: 0, jump: false },
        botAi: p.isBot ? {
          laneBias: (Math.random() - 0.5) * 7.5,
          skillUseAt: 0,
          jumpCdUntil: 0,
          speedTrait: 0.84 + Math.random() * 0.20,
          nextLaneShiftAt: 0
        } : null
      };
    });

    this.finishedCount = 0;
    this.winner = null;
    this.standings = [];
    this.isGameOver = false;
  }

  updatePlayersList(playersList) {
    this.humanPlayers = Array.from(playersList || []);
    if (this.phase === 'setup') {
      this.buildCourseAndRunners();
    }
  }

  updateSetupConfig(config = {}) {
    if (this.phase !== 'setup' && this.phase !== 'finished') return;
    if (config.mapId && WIPEOUT_MAPS[config.mapId]) this.mapId = config.mapId;
    if (config.themeId && WIPEOUT_THEMES[config.themeId]) this.themeId = config.themeId;
    if (typeof config.botCount === 'number') {
      this.botCount = Math.max(0, Math.min(8, Math.round(config.botCount)));
      this.buildCourseAndRunners();
    }
  }

  triggerRoulette(autoStart = false) {
    const now = Date.now();
    // Pick a fresh random theme (prefer a different one if possible for fun variety)
    const others = WIPEOUT_THEME_IDS.filter(id => id !== this.themeId);
    const pool = others.length > 0 && Math.random() < 0.8 ? others : WIPEOUT_THEME_IDS;
    this.rouletteTargetTheme = pool[Math.floor(Math.random() * pool.length)];
    this.rouletteAutoStart = Boolean(autoStart);
    this.phase = 'roulette';
    this.phaseStartedAt = now;
    this._pendingEvents.push({
      type: 'roulette_start',
      targetTheme: this.rouletteTargetTheme,
      duration: this.rouletteDuration
    });
  }

  startRace(now = Date.now()) {
    this.buildCourseAndRunners();
    this.phase = 'countdown';
    this.phaseStartedAt = now;
    this.simTime = 0;
    this._pendingEvents.push({ type: 'countdown_start', themeId: this.themeId });
  }

  returnToSetup() {
    this.phase = 'setup';
    this.phaseStartedAt = Date.now();
    this.buildCourseAndRunners();
  }

  handlePlayerInput(playerId, data) {
    const p = this.players[playerId];
    if (!p || p.isBot) return;
    const now = Date.now();

    if (data.movement) {
      const mx = Math.max(-1, Math.min(1, Number(data.movement.x) || 0));
      const mz = Math.max(-1, Math.min(1, Number(data.movement.z) || 0));
      const len = Math.hypot(mx, mz);
      p.input.mx = len > 0 ? mx / len : 0;
      p.input.mz = len > 0 ? mz / len : 0;
    }

    if (data.jump) {
      p.jumpBufferedUntil = now + 180;
    }

    if (data.action === 'use_skill') {
      this.activateSkill(p, now, this._pendingEvents);
    }
  }

  activateSkill(p, now, events) {
    if (this.phase !== 'racing' || p.finished || !p.skill) return;
    const skillId = p.skill;
    p.skill = null;

    if (skillId === 'turbo') {
      p.turboUntil = now + 3200;
      events.push({ type: 'skill_turbo', playerId: p.id, x: p.x, y: p.y, z: p.z });
    } else if (skillId === 'push') {
      let hitCount = 0;
      for (const other of Object.values(this.players)) {
        if (other.id === p.id || other.finished || now < other.invulnUntil) continue;
        const dx = other.x - p.x;
        const dz = other.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 10.5 && Math.abs(other.y - p.y) < 4.5) {
          const ang = dist > 0.05 ? Math.atan2(dz, dx) : (Math.random() * Math.PI * 2);
          other.vx += Math.cos(ang) * 23;
          other.vz += Math.sin(ang) * 23;
          other.vy = Math.max(other.vy, 9.5);
          other.grounded = false;
          other.stunnedUntil = now + 480;
          hitCount++;
        }
      }
      events.push({ type: 'skill_push', playerId: p.id, x: p.x, y: p.y, z: p.z, hitCount });
    } else if (skillId === 'freeze') {
      // Find nearest rival ahead (or closest overall within 55 units)
      let target = null;
      let bestScore = Infinity;
      for (const other of Object.values(this.players)) {
        if (other.id === p.id || other.finished) continue;
        const d = Math.hypot(other.x - p.x, other.z - p.z);
        if (d > 65) continue;
        const aheadBonus = other.z < p.z ? 0.65 : 1.15;
        const sc = d * aheadBonus;
        if (sc < bestScore) {
          bestScore = sc;
          target = other;
        }
      }
      if (target) {
        target.slowedUntil = now + 3600;
        events.push({
          type: 'skill_freeze',
          playerId: p.id,
          targetId: target.id,
          targetName: target.name,
          x: target.x,
          y: target.y,
          z: target.z
        });
      } else {
        events.push({ type: 'skill_freeze', playerId: p.id, targetId: null, x: p.x, y: p.y, z: p.z });
      }
    } else if (skillId === 'banana') {
      const bx = p.x - Math.sin(p.facing) * 2.2;
      const bz = p.z - Math.cos(p.facing) * 2.2;
      this.bananaTraps.push({
        id: `ban_${now}_${Math.random().toString(36).slice(2, 5)}`,
        ownerId: p.id,
        x: bx,
        y: p.y + 0.35,
        z: bz,
        expiresAt: now + 18000
      });
      events.push({ type: 'skill_banana', playerId: p.id, x: bx, y: p.y, z: bz });
    }
  }

  getSurfaceHeightAt(x, z, curY, now, simTime) {
    let bestY = -Infinity;
    let carryVx = 0;
    let carryVz = 0;
    let steppedTile = null;

    // 1. Static platforms & sloped ramps
    for (let i = 0; i < this.platforms.length; i++) {
      const pl = this.platforms[i];
      const halfW = pl.w / 2 + 0.55;
      const halfD = pl.d / 2 + 0.55;
      if (x >= pl.x - halfW && x <= pl.x + halfW && z >= pl.z - halfD && z <= pl.z + halfD) {
        let surfY = pl.y;
        if (pl.kind === 'ramp' && typeof pl.yEnd === 'number') {
          const zStart = pl.z + pl.d / 2;
          const zEnd = pl.z - pl.d / 2;
          const t = Math.max(0, Math.min(1, (zStart - z) / Math.max(0.01, zStart - zEnd)));
          surfY = pl.y + (pl.yEnd - pl.y) * t;
        }
        if (surfY <= curY + 1.85 && surfY > bestY) {
          bestY = surfY;
          if (pl.kind === 'ramp') {
            // Subtle uphill pushback feel
            carryVz = 1.8;
          }
        }
      }
    }

    // 2. Crumbling / Breaking Tiles
    for (let i = 0; i < this.breakTiles.length; i++) {
      const bt = this.breakTiles[i];
      if (bt.state === 'broken') continue;
      if (x >= bt.x - bt.w / 2 - 0.45 && x <= bt.x + bt.w / 2 + 0.45 && z >= bt.z - bt.d / 2 - 0.45 && z <= bt.z + bt.d / 2 + 0.45) {
        if (bt.y <= curY + 1.75 && bt.y > bestY) {
          bestY = bt.y;
          steppedTile = bt;
        }
      }
    }

    // 3. Rotating Turntable Discs
    for (let i = 0; i < this.turntables.length; i++) {
      const tt = this.turntables[i];
      const dx = x - tt.x;
      const dz = z - tt.z;
      const rSq = dx * dx + dz * dz;
      if (rSq <= (tt.radius + 0.45) ** 2) {
        if (tt.y <= curY + 1.75 && tt.y > bestY) {
          bestY = tt.y;
          // Tangential rotational carry velocity!
          carryVx = -dz * tt.speed;
          carryVz = dx * tt.speed;
        }
      }
    }

    return { surfY: bestY, carryVx, carryVz, steppedTile };
  }

  updateBots(now, simTime, events) {
    for (const bot of Object.values(this.players)) {
      if (!bot.isBot || bot.finished) continue;
      const ai = bot.botAi;
      if (!ai) continue;

      if (now >= (ai.nextLaneShiftAt || 0)) {
        ai.nextLaneShiftAt = now + 1800 + Math.random() * 2200;
        ai.laneBias = (Math.random() - 0.5) * 6.5;
      }

      // Compute smart target X per course section!
      let targetX = ai.laneBias;
      if (bot.z > -34) {
        // Aim for left or right bounce pad
        targetX = ai.laneBias < 0 ? -6.5 : 6.5;
      } else if (bot.z > -54) {
        targetX = 0;
      } else if (bot.z > -114) {
        targetX = Math.max(-5.5, Math.min(5.5, ai.laneBias));
      } else if (bot.z > -162) {
        // Pick a solid tile ahead
        let bestTile = null;
        let bestDist = Infinity;
        for (const bt of this.breakTiles) {
          if (bt.state !== 'solid') continue;
          if (bt.z < bot.z - 1 && bt.z > bot.z - 11) {
            const d = Math.abs(bt.x - bot.x);
            if (d < bestDist) {
              bestDist = d;
              bestTile = bt;
            }
          }
        }
        targetX = bestTile ? bestTile.x : 0;
      } else if (bot.z > -222) {
        targetX = Math.max(-3.6, Math.min(3.6, ai.laneBias * 0.55));
      } else if (bot.z > -272) {
        // Aim for next turntable center
        if (bot.z > -246) targetX = -2.2;
        else if (bot.z > -259) targetX = 2.6;
        else targetX = -1.5;
      } else {
        targetX = Math.max(-5.5, Math.min(5.5, ai.laneBias));
      }

      const dx = targetX - bot.x;
      const steerX = Math.max(-1, Math.min(1, dx * 0.35));
      const len = Math.hypot(steerX, -1);
      bot.input.mx = (steerX / len) * ai.speedTrait;
      bot.input.mz = (-1 / len) * ai.speedTrait;

      // Jump smartly over sweepers, gaps, rollers & crumbling tiles!
      if (bot.grounded && now >= (ai.jumpCdUntil || 0)) {
        let shouldJump = false;
        // Jump before gaps
        if (Math.abs(bot.z + 18) < 1.8 || Math.abs(bot.z + 125.5) < 1.5 || Math.abs(bot.z + 233.5) < 1.5) {
          shouldJump = true;
        }
        // Jump over approaching sweeper arm
        for (const sw of this.sweepers) {
          if (Math.abs(bot.z - sw.z) < 7.5) {
            const ang = simTime * sw.speed + sw.phase;
            const armDirX = Math.cos(ang);
            const armDirZ = Math.sin(ang);
            const proj = (bot.x - sw.x) * armDirX + (bot.z - sw.z) * armDirZ;
            const perp = Math.abs((bot.x - sw.x) * -armDirZ + (bot.z - sw.z) * armDirX);
            if (Math.abs(proj) < sw.length && perp < 2.6) {
              shouldJump = true;
            }
          }
        }
        // Jump on crumbling tile
        if (bot.z < -126 && bot.z > -162 && Math.random() < 0.08) {
          shouldJump = true;
        }
        if (shouldJump) {
          bot.jumpBufferedUntil = now + 120;
          ai.jumpCdUntil = now + 700;
        }
      }

      // Use picked-up skill!
      if (bot.skill && now >= (ai.skillUseAt || 0)) {
        this.activateSkill(bot, now, events);
      }
    }
  }

  tick(now = Date.now()) {
    const dt = Math.min(0.055, Math.max(0.012, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;

    const events = this._pendingEvents || [];
    this._pendingEvents = [];

    // Phase transitions
    if (this.phase === 'roulette') {
      if (now - this.phaseStartedAt >= this.rouletteDuration) {
        this.themeId = this.rouletteTargetTheme || this.themeId;
        events.push({ type: 'roulette_landed', themeId: this.themeId });
        if (this.rouletteAutoStart) {
          this.startRace(now);
        } else {
          this.phase = 'setup';
          this.phaseStartedAt = now;
        }
      }
      return { state: this.getTickState(now), events, gameOver: false };
    }

    if (this.phase === 'countdown') {
      this.simTime += dt * 0.6;
      if (now - this.phaseStartedAt >= this.countdownDuration) {
        this.phase = 'racing';
        this.raceStartedAt = now;
        events.push({ type: 'race_go' });
      }
      return { state: this.getTickState(now), events, gameOver: false };
    }

    if (this.phase === 'setup') {
      this.simTime += dt;
      return { state: this.getTickState(now), events, gameOver: false };
    }

    if (this.phase === 'finished') {
      this.simTime += dt;
      return { state: this.getTickState(now), events, gameOver: false };
    }

    // ---- RACING PHASE ----
    this.simTime += dt;
    const simTime = this.simTime;

    // 1. Update Breaking Tiles timers
    for (let i = 0; i < this.breakTiles.length; i++) {
      const bt = this.breakTiles[i];
      if (bt.state === 'shaking' && now >= bt.stateUntil) {
        bt.state = 'broken';
        bt.stateUntil = now + 3400;
        events.push({ type: 'tile_break', x: bt.x, y: bt.y, z: bt.z });
      } else if (bt.state === 'broken' && now >= bt.stateUntil) {
        bt.state = 'solid';
      }
    }

    // 2. Respawn Mystery Skill Boxes
    for (let i = 0; i < this.skillBoxes.length; i++) {
      const sb = this.skillBoxes[i];
      if (!sb.active && now >= sb.respawnAt) sb.active = true;
    }

    // 3. Clean expired banana traps
    for (let i = this.bananaTraps.length - 1; i >= 0; i--) {
      if (now >= this.bananaTraps[i].expiresAt) this.bananaTraps.splice(i, 1);
    }

    // 4. Update AI Runners
    this.updateBots(now, simTime, events);

    // 5. Update All Players Physics & Collisions
    const GRAVITY = 42;
    const JUMP_VY = 15.2;
    const BASE_RUN_SPEED = 14.6;

    for (const p of Object.values(this.players)) {
      if (p.finished) {
        // Gentle celebratory hop on finish platform!
        p.vx *= 0.85;
        p.vz *= 0.85;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        continue;
      }

      const isSlowed = now < p.slowedUntil;
      const isTurbo = now < p.turboUntil;
      const isStunned = now < p.stunnedUntil;

      let speedMult = 1.0;
      if (isSlowed) speedMult *= 0.45;
      if (isTurbo) speedMult *= 1.44;
      if (isStunned) speedMult *= 0.35;

      const targetVx = p.input.mx * BASE_RUN_SPEED * speedMult;
      const targetVz = p.input.mz * BASE_RUN_SPEED * speedMult;

      // Ground vs air acceleration (responsive yet bouncy!)
      const accel = p.grounded ? (isStunned ? 4 : 14) : 6.2;
      const blend = 1 - Math.exp(-accel * dt);
      p.vx += (targetVx - p.vx) * blend;
      p.vz += (targetVz - p.vz) * blend;

      if (Math.hypot(p.input.mx, p.input.mz) > 0.1) {
        p.facing = Math.atan2(p.input.mx, p.input.mz);
      }

      // Coyote time & buffered jump!
      if (p.grounded) p.coyoteUntil = now + 130;
      if (now <= p.jumpBufferedUntil && now <= p.coyoteUntil) {
        p.vy = JUMP_VY * (isTurbo ? 1.18 : 1.0);
        p.grounded = false;
        p.coyoteUntil = 0;
        p.jumpBufferedUntil = 0;
        events.push({ type: 'jump', playerId: p.id, x: p.x, y: p.y, z: p.z });
      }

      // Gravity & integrate
      p.vy -= GRAVITY * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;

      // Surface Landing / Standing Check
      const surf = this.getSurfaceHeightAt(p.x, p.z, p.y, now, simTime);
      if (surf.surfY > -Infinity && p.vy <= 0 && p.y <= surf.surfY + 0.35 && p.y >= surf.surfY - 1.8) {
        p.y = surf.surfY;
        p.vy = 0;
        p.grounded = true;
        // Apply rotating turntable or ramp carry!
        p.x += surf.carryVx * dt;
        p.z += surf.carryVz * dt;
        // Trigger crumbling tile!
        if (surf.steppedTile && surf.steppedTile.state === 'solid') {
          surf.steppedTile.state = 'shaking';
          surf.steppedTile.stateUntil = now + 560;
        }
      } else {
        p.grounded = false;
      }

      // Checkpoints progression (Never lose progress when you fall!)
      for (let i = this.checkpoints.length - 1; i > p.checkpointIndex; i--) {
        const cp = this.checkpoints[i];
        if (p.z <= cp.triggerZ && p.y >= cp.y - 2) {
          p.checkpointIndex = cp.index;
          p.checkpointX = cp.x + (Math.random() - 0.5) * 6;
          p.checkpointY = cp.y + 0.3;
          p.checkpointZ = cp.z;
          events.push({ type: 'checkpoint', playerId: p.id, cpIndex: cp.index, x: p.x, y: p.y, z: p.z });
          break;
        }
      }

      // Bounce Pads (Star Springs!)
      for (const bp of this.bouncePads) {
        if (Math.hypot(p.x - bp.x, p.z - bp.z) <= bp.radius + 0.7 && Math.abs(p.y - bp.y) < 1.8) {
          p.vy = bp.boostVy;
          p.vz = Math.min(p.vz, bp.boostVz);
          p.grounded = false;
          events.push({ type: 'bounce', playerId: p.id, x: bp.x, y: bp.y, z: bp.z });
        }
      }

      // Dynamic Obstacle Collisions (Skip while briefly invulnerable after respawn)
      if (now >= p.invulnUntil) {
        // A. Spinning Sweeper Bars
        for (const sw of this.sweepers) {
          if (Math.abs(p.y - sw.y) > 1.75) continue;
          const ang = simTime * sw.speed + sw.phase;
          const dirX = Math.cos(ang);
          const dirZ = Math.sin(ang);
          const relX = p.x - sw.x;
          const relZ = p.z - sw.z;
          const proj = relX * dirX + relZ * dirZ;
          const perp = relX * -dirZ + relZ * dirX;
          if (Math.abs(proj) <= sw.length + 0.5 && Math.abs(perp) <= 1.25) {
            const tangentSign = sw.speed >= 0 ? 1 : -1;
            const knockX = -dirZ * tangentSign * (proj >= 0 ? 1 : -1);
            const knockZ = dirX * tangentSign * (proj >= 0 ? 1 : -1);
            p.vx = knockX * 22;
            p.vz = knockZ * 22;
            p.vy = 10.5;
            p.grounded = false;
            p.stunnedUntil = now + 450;
            p.invulnUntil = now + 350;
            events.push({ type: 'knock', playerId: p.id, x: p.x, y: p.y, z: p.z });
          }
        }

        // B. Swinging Giant Pendulum Balls
        for (const pd of this.pendulums) {
          const swingAng = Math.sin(simTime * pd.speed + pd.phase) * pd.maxAngle;
          const ballX = pd.x + Math.sin(swingAng) * pd.armLen;
          const ballY = pd.pivotY - Math.cos(swingAng) * pd.armLen;
          const d3 = Math.hypot(p.x - ballX, (p.y + 1.1) - ballY, p.z - pd.z);
          if (d3 < pd.ballRadius + 1.0) {
            const swingVelSign = Math.cos(simTime * pd.speed + pd.phase) >= 0 ? 1 : -1;
            p.vx = swingVelSign * 24;
            p.vz += 5;
            p.vy = 11.5;
            p.grounded = false;
            p.stunnedUntil = now + 520;
            p.invulnUntil = now + 400;
            events.push({ type: 'knock', playerId: p.id, x: p.x, y: p.y, z: p.z });
          }
        }

        // C. Wall Punchers
        for (const pu of this.pushers) {
          const ext = Math.max(0, Math.sin(simTime * pu.speed + pu.phase)) ** 2;
          const pushFrontX = pu.baseX - pu.side * (ext * pu.reach);
          const minX = Math.min(pu.baseX, pushFrontX) - 0.8;
          const maxX = Math.max(pu.baseX, pushFrontX) + 0.8;
          if (p.x >= minX && p.x <= maxX && Math.abs(p.z - pu.z) <= pu.depth / 2 + 0.7 && Math.abs(p.y - (pu.y - 1.3)) < 2.2) {
            p.vx = -pu.side * 22;
            p.vy = 9.0;
            p.grounded = false;
            p.stunnedUntil = now + 420;
            p.invulnUntil = now + 350;
            events.push({ type: 'knock', playerId: p.id, x: p.x, y: p.y, z: p.z });
          }
        }

        // D. Rolling Giant Cylinders / Boulders on Ramp
        for (const rl of this.rollers) {
          const span = rl.zEnd - rl.zStart;
          const frac = ((simTime * rl.speed / span) + rl.phase) % 1;
          const rz = rl.zStart + frac * span;
          const rampT = Math.max(0, Math.min(1, (-272 - rz) / 30));
          const ry = 4.5 + 7.0 * rampT + rl.radius;
          if (Math.abs(p.x - rl.laneX) <= rl.width / 2 + 0.75 && Math.abs(p.z - rz) <= rl.radius + 0.75 && Math.abs((p.y + 1.0) - ry) <= rl.radius + 1.1) {
            p.vz = 19;
            p.vx += (p.x >= rl.laneX ? 1 : -1) * 11;
            p.vy = 10.5;
            p.grounded = false;
            p.stunnedUntil = now + 480;
            p.invulnUntil = now + 380;
            events.push({ type: 'knock', playerId: p.id, x: p.x, y: p.y, z: p.z });
          }
        }

        // E. Banana Traps (Dropped by rivals!)
        for (let bi = this.bananaTraps.length - 1; bi >= 0; bi--) {
          const ban = this.bananaTraps[bi];
          if (ban.ownerId === p.id && now < ban.expiresAt - 16500) continue; // brief owner grace
          if (Math.hypot(p.x - ban.x, p.z - ban.z) < 1.8 && Math.abs(p.y - ban.y) < 1.8) {
            this.bananaTraps.splice(bi, 1);
            p.vx += (Math.random() < 0.5 ? -1 : 1) * 18;
            p.vz += 10;
            p.vy = 9.0;
            p.grounded = false;
            p.stunnedUntil = now + 750;
            events.push({ type: 'banana_slip', playerId: p.id, x: p.x, y: p.y, z: p.z });
            break;
          }
        }
      }

      // Mystery Skill Box Pickup!
      if (!p.skill) {
        for (const sb of this.skillBoxes) {
          if (!sb.active) continue;
          if (Math.hypot(p.x - sb.x, p.z - sb.z) < 2.2 && Math.abs((p.y + 1) - sb.y) < 2.6) {
            sb.active = false;
            sb.respawnAt = now + 6200;
            p.skill = SKILL_KEYS[Math.floor(Math.random() * SKILL_KEYS.length)];
            if (p.isBot && p.botAi) {
              p.botAi.skillUseAt = now + 900 + Math.random() * 2400;
            }
            events.push({ type: 'skill_pickup', playerId: p.id, skill: p.skill, x: sb.x, y: sb.y, z: sb.z });
            break;
          }
        }
      }

      // Soft player-to-player bump (Fall Guys crowd shove!)
      for (const other of Object.values(this.players)) {
        if (other.id <= p.id || other.finished) continue;
        const dx = other.x - p.x;
        const dz = other.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.75 && Math.abs(other.y - p.y) < 1.8) {
          const push = (1.75 - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          p.x -= nx * push;
          p.z -= nz * push;
          other.x += nx * push;
          other.z += nz * push;
        }
      }

      // Fall Out of Bounds -> Instant Checkpoint Respawn!
      if (p.y < -12) {
        p.falls += 1;
        p.x = p.checkpointX;
        p.y = p.checkpointY + 2.2;
        p.z = p.checkpointZ;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.grounded = false;
        p.invulnUntil = now + 900;
        p.stunnedUntil = 0;
        events.push({ type: 'fall_respawn', playerId: p.id, x: p.x, y: p.y, z: p.z });
      }

      // Check FINISH Arch Crossing!
      if (p.z <= this.finishZ && p.y >= this.finishY - 2) {
        p.finished = true;
        this.finishedCount += 1;
        p.finishOrder = this.finishedCount;
        p.finishTimeMs = now - this.raceStartedAt;
        if (!this.winner) {
          this.winner = p;
          // 5.5s grace window so trailing runners can finish for 2nd/3rd place before podium!
          this.finishGraceUntil = now + 5500;
        }
        events.push({
          type: 'player_finish',
          playerId: p.id,
          playerName: p.name,
          avatar: p.avatar,
          place: p.finishOrder,
          timeMs: p.finishTimeMs,
          x: p.x,
          y: p.y,
          z: p.z
        });
      }
    }

    // Check if everyone finished OR finish grace window elapsed -> End Race cleanly!
    const allPlayers = Object.values(this.players);
    const allHumansFinished = allPlayers.filter(p => !p.isBot).every(p => p.finished);
    if (this.winner && (allHumansFinished || now >= this.finishGraceUntil)) {
      this.finishRace(now, events);
    }

    return { state: this.getTickState(now), events, gameOver: false };
  }

  finishRace(now, events) {
    this.phase = 'finished';
    this.phaseStartedAt = now;
    this.isGameOver = true;
    const sorted = Object.values(this.players).sort((a, b) => {
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return a.z - b.z; // More negative Z = further ahead!
    });
    this.standings = sorted.map((p, i) => ({
      rank: i + 1,
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      isBot: p.isBot,
      finished: p.finished,
      finishTimeMs: p.finishTimeMs,
      falls: p.falls,
      progress: Math.max(0, Math.min(100, Math.round(((4 - p.z) / (4 - this.finishZ)) * 100)))
    }));
    events.push({ type: 'race_finished', winner: this.standings[0], standings: this.standings });
  }

  getStaticCourse() {
    return {
      sessionId: this.sessionId,
      mapId: this.mapId,
      platforms: this.platforms,
      checkpoints: this.checkpoints,
      bouncePads: this.bouncePads,
      sweepers: this.sweepers,
      pendulums: this.pendulums,
      pushers: this.pushers,
      turntables: this.turntables,
      rollers: this.rollers,
      finishZ: this.finishZ,
      finishY: this.finishY
    };
  }

  getTickState(now = Date.now()) {
    const countdownRemainingMs = this.phase === 'countdown'
      ? Math.max(0, this.countdownDuration - (now - this.phaseStartedAt))
      : 0;

    return {
      sessionId: this.sessionId,
      phase: this.phase,
      mapId: this.mapId,
      themeId: this.themeId,
      botCount: this.botCount,
      simTime: Math.round(this.simTime * 1000) / 1000,
      raceElapsedMs: this.phase === 'racing' ? Math.max(0, now - this.raceStartedAt) : 0,
      countdownRemainingMs,
      rouletteTargetTheme: this.rouletteTargetTheme,
      rouletteStartedAt: this.phase === 'roulette' ? this.phaseStartedAt : 0,
      rouletteDuration: this.rouletteDuration,
      finishGraceMs: this.winner && this.phase === 'racing' ? Math.max(0, this.finishGraceUntil - now) : 0,
      winner: this.winner ? { id: this.winner.id, name: this.winner.name, avatar: this.winner.avatar } : null,
      standings: this.standings,
      breakTiles: this.breakTiles.map(bt => ({
        id: bt.id,
        x: bt.x,
        y: bt.y,
        z: bt.z,
        w: bt.w,
        d: bt.d,
        state: bt.state
      })),
      skillBoxes: this.skillBoxes.map(sb => ({
        id: sb.id,
        x: sb.x,
        y: sb.y,
        z: sb.z,
        active: sb.active
      })),
      bananaTraps: this.bananaTraps.map(b => ({
        id: b.id,
        x: b.x,
        y: b.y,
        z: b.z
      })),
      players: Object.values(this.players).map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        isBot: p.isBot,
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        vx: Math.round(p.vx * 10) / 10,
        vy: Math.round(p.vy * 10) / 10,
        vz: Math.round(p.vz * 10) / 10,
        facing: Math.round(p.facing * 100) / 100,
        grounded: p.grounded,
        checkpointIndex: p.checkpointIndex,
        finished: p.finished,
        finishOrder: p.finishOrder,
        falls: p.falls,
        skill: p.skill,
        isSlowed: now < p.slowedUntil,
        isTurbo: now < p.turboUntil,
        isStunned: now < p.stunnedUntil,
        progress: Math.max(0, Math.min(100, Math.round(((4 - p.z) / (4 - this.finishZ)) * 100)))
      }))
    };
  }
}
