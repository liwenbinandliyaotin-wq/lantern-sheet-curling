// Tiny WebAudio sound kit: ice rumble, stone clacks, brush swishes and
// soft chimes, all synthesised — no audio files, no network.
export class CurlingAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Looping filtered noise under a sliding stone; gain follows its speed.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    source.connect(filter).connect(this.rumbleGain).connect(this.ctx.destination);
    source.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.rumbleGain) this.rumbleGain.gain.value = 0;
    return this.muted;
  }

  setRumble(speed, sweeping) {
    if (!this.ctx || !this.rumbleGain) return;
    const target = this.muted ? 0 : Math.min(0.14, speed / 2600) * (sweeping ? 1.5 : 1);
    this.rumbleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  tone(freq, dur = 0.16, type = 'sine', gain = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  release() { this.tone(196, 0.22, 'triangle', 0.1); this.tone(294, 0.18, 'sine', 0.07, 0.05); }
  clack(force = 120) {
    const g = Math.min(0.3, 0.05 + force / 900);
    this.tone(Math.min(1900, 1180 + force * 2), 0.07, 'square', g * 0.5);
    this.tone(640, 0.11, 'triangle', g);
  }
  sweepTick() { this.tone(2400 + Math.random() * 600, 0.04, 'sawtooth', 0.012); }
  score(good) {
    const notes = good ? [523, 659, 784] : [392, 330, 262];
    notes.forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.11, i * 0.11));
  }
  click() { this.tone(880, 0.05, 'sine', 0.05); }
}
