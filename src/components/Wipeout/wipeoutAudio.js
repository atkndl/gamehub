/**
 * Lightweight Web Audio Synthesizer for Wipeout 3D
 * Includes crisp "tık-tık-tık" roulette wheel ticks, spring boings, knockbacks, skills & fanfare!
 */
class WipeoutSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freqStart, freqEnd, dur, type = 'sine', gainVal = 0.14, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Crisp wooden "tık" for theme roulette spin!
  playRouletteTick(pitch = 1) {
    this.tone(720 * pitch, 340 * pitch, 0.045, 'triangle', 0.16);
  }

  playRouletteWin() {
    this.tone(523, 523, 0.12, 'triangle', 0.16, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.16, 0.09);
    this.tone(784, 784, 0.14, 'triangle', 0.18, 0.18);
    this.tone(1046, 1046, 0.34, 'sine', 0.2, 0.27);
  }

  playCountdownBeep(go = false) {
    if (go) {
      this.tone(880, 1180, 0.32, 'triangle', 0.2);
    } else {
      this.tone(440, 420, 0.14, 'sine', 0.14);
    }
  }

  playJump() {
    this.tone(240, 520, 0.12, 'sine', 0.11);
  }

  playBounce() {
    this.tone(210, 780, 0.22, 'sine', 0.18);
    this.tone(420, 960, 0.16, 'triangle', 0.1, 0.05);
  }

  playKnock() {
    this.tone(180, 55, 0.19, 'sawtooth', 0.16);
    this.tone(360, 120, 0.12, 'square', 0.08);
  }

  playTileBreak() {
    this.tone(310, 110, 0.14, 'triangle', 0.11);
  }

  playCheckpoint() {
    this.tone(587, 587, 0.09, 'sine', 0.13, 0);
    this.tone(880, 880, 0.18, 'sine', 0.15, 0.08);
  }

  playFall() {
    this.tone(480, 130, 0.32, 'sine', 0.13);
  }

  playSkillPickup() {
    this.tone(520, 780, 0.09, 'triangle', 0.14, 0);
    this.tone(780, 1160, 0.13, 'triangle', 0.15, 0.08);
  }

  playSkillUse(kind) {
    if (kind === 'push') {
      this.tone(260, 70, 0.24, 'sawtooth', 0.18);
    } else if (kind === 'freeze') {
      this.tone(1320, 620, 0.26, 'sine', 0.15);
      this.tone(1760, 980, 0.18, 'triangle', 0.1, 0.05);
    } else if (kind === 'banana') {
      this.tone(620, 260, 0.16, 'sine', 0.14);
    } else {
      this.tone(340, 960, 0.28, 'sawtooth', 0.14);
    }
  }

  playFinishFanfare() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === 4 ? 0.45 : 0.13, 'triangle', 0.18, idx * 0.09);
    });
  }
}

export const wipeoutSfx = new WipeoutSoundEngine();
