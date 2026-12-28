// The sound behind the volume sliders: a slow tune and some water, made on the
// spot. Nothing plays before someone presses Play.
const TUNE = [220, 277.2, 329.6, 415.3, 329.6, 277.2, 246.9, 329.6, 370, 493.9, 370, 329.6];

export class Sound {
  private ctx = new AudioContext();
  private mac = this.ctx.createGain();
  private tape = this.ctx.createGain();
  private game = this.ctx.createGain();
  private timer = 0;
  private at = 0;

  constructor() {
    this.mac.connect(this.ctx.destination);
    this.tape.connect(this.mac);
    this.game.connect(this.mac);
    const n = this.ctx.sampleRate * 3, noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (.55 + .45 * Math.sin((i / n) * Math.PI * 2));
    const water = this.ctx.createBufferSource(), low = this.ctx.createBiquadFilter();
    water.buffer = noise; water.loop = true;
    low.type = 'lowpass'; low.frequency.value = 520;
    water.connect(low).connect(this.game);
    water.start();
  }

  level(v: { mac: number; tape: number; game: number }) {
    const t = this.ctx.currentTime;
    this.mac.gain.setTargetAtTime(v.mac * .7, t, .03);
    this.tape.gain.setTargetAtTime(v.tape * .5, t, .03);
    this.game.gain.setTargetAtTime(v.game * .3, t, .03);
  }

  start() {
    void this.ctx.resume();
    clearInterval(this.timer);
    this.note();
    this.timer = window.setInterval(() => this.note(), 620);
  }

  private note() {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = TUNE[this.at++ % TUNE.length]!;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.5, t + .02);
    g.gain.exponentialRampToValueAtTime(.001, t + 1.7);
    o.connect(g).connect(this.tape);
    o.start(t);
    o.stop(t + 1.8);
  }

  stop() { clearInterval(this.timer); void this.ctx.suspend(); }
  end() { clearInterval(this.timer); void this.ctx.close(); }
}
