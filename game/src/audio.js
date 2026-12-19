// Every sound is synthesised: a puttering engine, wind, ring chimes,
// a stall buzzer and a soft thump for the landing you meant to make.
export class FlightAudio {
  constructor() { this.ctx = null; this.enabled = true; this.engine = null; }
  ensure() {
    if (this.ctx || !this.enabled) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = this.ctx.createOscillator(); osc.type = 'sawtooth';
      const sub = this.ctx.createOscillator(); sub.type = 'square';
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      const gain = this.ctx.createGain(); gain.gain.value = 0;
      osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      osc.start(); sub.start();
      this.engine = { osc, sub, filter, gain };
    } catch { this.enabled = false; }
  }
  setEngine(throttle, speed, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 74 + speed * 0.08;
    this.engine.osc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engine.sub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(300 + throttle * 620, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(flying && this.enabled ? 0.028 + throttle * 0.035 : 0, t, 0.12);
  }
  tone(freq, dur = 0.18, type = 'sine', gain = 0.08, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  ring(centred) { this.tone(centred ? 1046 : 784, 0.22, 'sine', 0.09); this.tone(centred ? 1568 : 1175, 0.3, 'sine', 0.06, 0.07); }
  stall() { this.tone(196, 0.12, 'square', 0.035); }
  thump() { this.tone(72, 0.35, 'sine', 0.16); this.tone(118, 0.2, 'triangle', 0.08, 0.03); }
  crash() { this.tone(58, 0.7, 'sawtooth', 0.14); this.tone(41, 0.9, 'sine', 0.18, 0.05); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.09, i * 0.13)); }
  toggle() { this.enabled = !this.enabled; if (!this.enabled) this.setEngine(0, 0, false); return this.enabled; }
}
