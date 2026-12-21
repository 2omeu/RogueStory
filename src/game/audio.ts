// Lightweight synthesized Web Audio FX — zero external assets required.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(420, 280, 0.06, 'triangle', 0.045);
  }

  move() {
    this.tone(240, 320, 0.09, 'sine', 0.05);
  }

  jump() {
    this.tone(180, 460, 0.16, 'sine', 0.055);
    this.tone(360, 140, 0.12, 'triangle', 0.04, 0.18);
  }

  hit() {
    this.tone(160, 58, 0.14, 'sawtooth', 0.075);
  }

  slash() {
    this.tone(680, 180, 0.12, 'sawtooth', 0.05);
  }

  fire() {
    this.tone(260, 95, 0.22, 'sawtooth', 0.055);
    this.tone(390, 130, 0.18, 'triangle', 0.04, 0.03);
  }

  explosion() {
    this.tone(120, 34, 0.34, 'sawtooth', 0.095);
    this.tone(85, 28, 0.28, 'square', 0.04, 0.02);
  }

  shield() {
    this.tone(330, 520, 0.16, 'triangle', 0.06);
    this.tone(495, 660, 0.14, 'sine', 0.04, 0.05);
  }

  heal() {
    this.tone(392, 523, 0.16, 'sine', 0.055);
    this.tone(523, 659, 0.2, 'sine', 0.05, 0.08);
  }

  craft() {
    this.tone(294, 440, 0.18, 'triangle', 0.06);
    this.tone(440, 587, 0.26, 'sine', 0.065, 0.1);
  }

  absorb() {
    this.tone(260, 520, 0.22, 'sine', 0.06);
  }

  victory() {
    this.tone(330, 330, 0.14, 'triangle', 0.065, 0);
    this.tone(440, 440, 0.16, 'triangle', 0.065, 0.11);
    this.tone(587, 659, 0.32, 'sine', 0.07, 0.22);
  }

  defeat() {
    this.tone(240, 180, 0.2, 'triangle', 0.065, 0);
    this.tone(180, 110, 0.36, 'sawtooth', 0.055, 0.16);
  }
}

export const sound = new SoundEngine();
