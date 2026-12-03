// Tidebreak Circuit — tiny WebAudio synth: engine hum, countdown beeps, lap chime,
// finish fanfare. No audio files, no network; everything is generated. The context
// is created on the first user gesture, so it never blocks loading or offline play.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setEngine(ratio, on) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const target = this.muted || !on ? 0 : 0.028 + ratio * 0.035;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(52 + ratio * 165, this.ctx.currentTime, 0.06);
  }

  beep(freq, seconds, type = 'square', volume = 0.12) {
    if (!this.ctx || this.muted) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + seconds);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + seconds);
    } catch { /* sound is decoration; never break the game */ }
  }

  countBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.35 : 0.14);
  }

  lapChime() {
    this.beep(660, 0.12, 'sine', 0.14);
    setTimeout(() => this.beep(990, 0.2, 'sine', 0.14), 110);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.28, 'triangle', 0.16), i * 140));
  }
}
