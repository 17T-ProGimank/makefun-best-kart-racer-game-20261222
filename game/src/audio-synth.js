// audio-synth.js — all sound is synthesised: engine hum that tracks speed,
// countdown beeps, pickup/boost/hit stingers and a finish jingle. No files.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engine = this.ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 60;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engine.start();
  }

  setEngine(speedFrac, boosting, active) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !active ? 0 : 0.028 + speedFrac * 0.035;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engine.frequency.setTargetAtTime(
      55 + speedFrac * 165 + (boosting ? 45 : 0), t, 0.06);
  }

  tone(freq, dur = 0.16, type = 'square', vol = 0.09, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.25, vol = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  play(name) {
    this.ensure();
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'count': this.tone(440, 0.18, 'square', 0.1); break;
      case 'go': this.tone(880, 0.42, 'square', 0.12); this.tone(1320, 0.42, 'triangle', 0.08); break;
      case 'pickup': this.tone(660, 0.1, 'triangle', 0.1); this.tone(990, 0.14, 'triangle', 0.1, null, 0.08); break;
      case 'boost': this.noise(0.4, 0.1); this.tone(300, 0.4, 'sawtooth', 0.06, 900); break;
      case 'drift': this.noise(0.18, 0.05); break;
      case 'hit': this.noise(0.3, 0.16); this.tone(220, 0.35, 'square', 0.1, 70); break;
      case 'shield': this.tone(520, 0.2, 'sine', 0.11, 780); break;
      case 'gull': this.tone(1400, 0.16, 'square', 0.07, 900); this.tone(1500, 0.16, 'square', 0.07, 950, 0.18); break;
      case 'bump': this.noise(0.12, 0.1); this.tone(140, 0.14, 'triangle', 0.1, 80); break;
      case 'lap': this.tone(784, 0.14, 'triangle', 0.1); this.tone(1046, 0.2, 'triangle', 0.1, null, 0.12); break;
      case 'finish':
        [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
          this.tone(f, 0.26, 'triangle', 0.11, null, i * 0.16));
        break;
      case 'click': this.tone(700, 0.07, 'triangle', 0.07); break;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
