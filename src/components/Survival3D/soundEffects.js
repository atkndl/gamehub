/**
 * Procedural Web Audio SFX Synthesizer for Survival 3D (Feature 8)
 * Zero external audio downloads — instant, crisp, lightweight cartoon-tactical sound effects.
 */

class Survival3DSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = this.ctx.sampleRate * 0.6;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', vol = 0.16, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, filterFreq = 1200, vol = 0.2, filterType = 'lowpass', delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playWeapon(weaponId) {
    if (weaponId === 'awm' || weaponId === 'mosin') {
      this.playNoise(0.28, 1600, 0.26, 'bandpass');
      this.playTone(190, 45, 0.24, 'sawtooth', 0.22);
    } else if (weaponId === 'rpg') {
      this.playNoise(0.42, 700, 0.28, 'lowpass');
      this.playTone(260, 90, 0.35, 'triangle', 0.18);
    } else if (weaponId === 'm870') {
      this.playNoise(0.22, 900, 0.26, 'lowpass');
      this.playTone(140, 48, 0.16, 'square', 0.16);
    } else if (weaponId === 'mp5') {
      this.playNoise(0.06, 2200, 0.12, 'highpass');
      this.playTone(320, 140, 0.05, 'triangle', 0.09);
    } else {
      this.playNoise(0.11, 1500, 0.16, 'bandpass');
      this.playTone(240, 85, 0.09, 'sawtooth', 0.11);
    }
  }

  playExplosion(big = true) {
    this.playNoise(big ? 0.52 : 0.32, big ? 480 : 680, big ? 0.34 : 0.22, 'lowpass');
    this.playTone(115, 28, big ? 0.45 : 0.26, 'sine', big ? 0.28 : 0.18);
  }

  playImpulse() {
    this.playTone(220, 960, 0.16, 'sine', 0.22);
    this.playTone(880, 140, 0.26, 'triangle', 0.16, 0.08);
  }

  playSmokePop() {
    this.playNoise(0.45, 900, 0.18, 'bandpass');
    this.playTone(320, 120, 0.12, 'sine', 0.1);
  }

  playJumpPad() {
    this.playTone(240, 880, 0.22, 'sine', 0.2);
    this.playTone(420, 1220, 0.18, 'triangle', 0.12, 0.05);
  }

  playScooterBell() {
    this.playTone(1560, 1560, 0.12, 'sine', 0.16, 0);
    this.playTone(2090, 2090, 0.18, 'sine', 0.14, 0.08);
  }

  playScooterMount() {
    this.playTone(180, 420, 0.14, 'triangle', 0.14);
  }

  playPickup() {
    this.playTone(587, 880, 0.09, 'sine', 0.14, 0);
    this.playTone(880, 1174, 0.12, 'sine', 0.13, 0.06);
  }

  playAirdropAlert() {
    this.playTone(523, 659, 0.18, 'triangle', 0.16, 0);
    this.playTone(659, 784, 0.24, 'triangle', 0.16, 0.15);
  }

  playBombardmentSiren() {
    this.playTone(440, 680, 0.35, 'sawtooth', 0.12, 0);
    this.playTone(680, 440, 0.35, 'sawtooth', 0.12, 0.35);
  }

  playEmote() {
    this.playTone(520, 780, 0.1, 'sine', 0.13, 0);
    this.playTone(780, 1040, 0.14, 'sine', 0.13, 0.07);
  }

  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.26, 'triangle', 0.18, idx * 0.12);
    });
  }

  playCrateHit() {
    this.playNoise(0.08, 750, 0.16, 'bandpass');
    this.playTone(170, 85, 0.07, 'square', 0.08);
  }

  playCrateBreak() {
    this.playNoise(0.24, 920, 0.26, 'bandpass');
    this.playTone(165, 52, 0.18, 'sawtooth', 0.14);
    this.playTone(320, 120, 0.12, 'triangle', 0.11, 0.04);
  }

  playMissileWhistle() {
    this.playTone(980, 260, 0.75, 'sine', 0.09);
  }

  playRicochet() {
    this.playTone(1850, 620, 0.14, 'sine', 0.11);
  }

  playParachuteLand() {
    // Soft cushioned boot touchdown + canopy rustle
    this.playNoise(0.18, 650, 0.15, 'lowpass');
    this.playTone(135, 58, 0.14, 'sine', 0.13);
  }

  playRouletteTick(pitch = 1) {
    this.playTone(720 * pitch, 340 * pitch, 0.045, 'triangle', 0.15);
  }

  playRouletteWin() {
    this.playTone(523, 523, 0.12, 'triangle', 0.15, 0);
    this.playTone(659, 659, 0.12, 'triangle', 0.15, 0.09);
    this.playTone(784, 784, 0.14, 'triangle', 0.17, 0.18);
    this.playTone(1046, 1046, 0.3, 'sine', 0.19, 0.27);
  }
}

export const survival3DSfx = new Survival3DSoundEngine();
