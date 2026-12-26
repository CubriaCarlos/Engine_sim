/**
 * Engine sound from the simulated gas flow. Runs inside an AudioWorklet, so no imports from the DOM side.
 * The crank angle is integrated here at audio rate and nudged towards the simulation, which sends
 * per-cylinder flow traces over the 720° cycle.
 */
export interface SynthState {
  omega: number;
  theta: number;
  /** Exhaust and intake port flow, kg/s, per cylinder over 720° in equal bins. */
  ex: Float32Array[];
  in: Float32Array[];
  /** How much room each cylinder's exhaust gas takes, against hot gas: a cylinder that has not fired puffs cold air. */
  heat: number[];
  /** Rate of pressure rise per cylinder, 0..1. */
  bang: number[];
  /** Cycle angle at which each cylinder fires. */
  fireAt: readonly number[];
  /** Pulse travel times along the pipes, s, and resonances, Hz. */
  tone: { header: number; can: number; body: number[]; airbox: number[] };
  /** Per valve: cycle angle at which it takes up lash / seats, and how hard. */
  ticks: { at: number; amp: number }[];
  /** Cycle angles at which a slack cam chain snaps tight, and how hard. */
  slaps: { at: number; amp: number }[];
  throttle: number;
  silencer: boolean;
  headers: boolean;
  airbox: boolean;
  coversOff: number;
  clutchRattle: number;
  clutchSlip: number;
  /** Speed of the starter and what it reaches unloaded, rad/s at the crank. Teeth on the crank's ring and on the motor, motor turns per crank turn. */
  starter: { spin: number; free: number; ring: number; pinion: number; reduction: number };
  fan: boolean;
  shake: number;
  cold: number;
  volume: number;
}

export interface SynthHit { type: 'pop' | 'knock' | 'clunk'; cyl: number; strength: number }

const TAU = Math.PI * 2;

class Delay {
  private buf: Float32Array;
  private w = 0;
  constructor(max: number) { this.buf = new Float32Array(max); }
  read(d: number): number {
    const n = this.buf.length;
    let r = this.w - d;
    while (r < 0) r += n;
    const i = r | 0;
    const f = r - i;
    return this.buf[i % n] * (1 - f) + this.buf[(i + 1) % n] * f;
  }
  write(x: number): void {
    this.buf[this.w] = x;
    this.w = (this.w + 1) % this.buf.length;
  }
}

/** Resonant 2-pole, unity peak gain. */
class Reson {
  private y1 = 0;
  private y2 = 0;
  private a1 = 0;
  private a2 = 0;
  private g = 0;
  constructor(sr: number, f: number, q: number) { this.set(sr, f, q); }
  set(sr: number, f: number, q: number): void {
    const r = Math.exp((-Math.PI * f) / (q * sr));
    this.a1 = 2 * r * Math.cos((TAU * f) / sr);
    this.a2 = -r * r;
    this.g = (1 - r * r) * Math.sin((TAU * f) / sr);
  }
  run(x: number): number {
    const y = this.g * x + this.a1 * this.y1 + this.a2 * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

class LowPass {
  y = 0;
  k: number;
  constructor(sr: number, f: number) { this.k = 1 - Math.exp((-TAU * f) / sr); }
  run(x: number): number { return (this.y += this.k * (x - this.y)); }
}

export class Synth {
  private s: SynthState | null = null;
  private theta = 0;
  private omega = 0;
  private seed = 1234567;
  private header: Delay[] = [];
  private back: LowPass[] = [];
  private can = new Delay(4096);
  private canLp: LowPass;
  private muffle: LowPass;
  private muffle2: LowPass;
  private body: Reson[] = [];
  private box: Reson[] = [];
  private boxLp: LowPass;
  private head: Reson[];
  private block: Reson[];
  private pingR: Reson;
  private noiseLp: LowPass;
  private dcX = 0;
  private dcY = 0;
  private tickEnv = 0;
  private slapEnv = 0;
  private slapTail = 0;
  private links: Reson[];
  private linksLp: LowPass;
  private bangEnv: number[] = [];
  private popEnv = 0;
  private pingEnv = 0;
  private clunkEnv = 0;
  private rattlePh = 0;
  private rattleEnv = 0;
  private spin = 0;
  private ringPh = 0;
  private motorPh = 0;
  private grit = 0;
  private casing: Reson[];
  private fanPh = 0;
  private fanAmp = 0;
  private gain = 0;
  private level = 0.02;
  private prev: number[] = [];

  constructor(private sr: number) {
    this.canLp = new LowPass(sr, 900);
    this.muffle = new LowPass(sr, 700);
    this.muffle2 = new LowPass(sr, 1500);
    this.boxLp = new LowPass(sr, 1800);
    this.head = [new Reson(sr, 2900, 9), new Reson(sr, 4700, 12), new Reson(sr, 6900, 10)];
    // Tone, length and unevenness of a slap were measured on a recording of a CB500: see docs/noise-hunt.
    this.links = [new Reson(sr, 2300, 1.6), new Reson(sr, 6500, 2.5), new Reson(sr, 8300, 4)];
    this.linksLp = new LowPass(sr, 5000);
    this.block = [new Reson(sr, 540, 5), new Reson(sr, 1180, 7), new Reson(sr, 1950, 8)];
    this.pingR = new Reson(sr, 7350, 30);
    this.noiseLp = new LowPass(sr, 3200);
    this.casing = [new Reson(sr, 760, 1.6), new Reson(sr, 1500, 1.8), new Reson(sr, 2700, 2)];
  }

  /** Crank angle the sound has reached, 0 to 720. */
  get angle(): number { return this.theta; }

  update(s: SynthState): void {
    if (!this.s) {
      this.theta = s.theta;
      this.header = s.ex.map(() => new Delay(2048));
      this.back = s.ex.map(() => new LowPass(this.sr, 2600));
      const { body, airbox } = s.tone;
      this.body = [2.2, 2.6, 3].map((q, i) => new Reson(this.sr, body[i], q));
      this.box = [3.2, 3.4].map((q, i) => new Reson(this.sr, airbox[i], q));
      this.bangEnv = s.ex.map(() => 0);
      this.prev = s.ex.map(() => 0);
    }
    this.s = s;
  }

  hit(h: SynthHit): void {
    if (h.type === 'pop') this.popEnv = Math.min(1.6, this.popEnv + 0.5 + h.strength);
    else if (h.type === 'knock') this.pingEnv = Math.min(1, this.pingEnv + 0.35 + h.strength * 0.5);
    else this.clunkEnv = h.strength;
  }

  private noise(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 1073741823.5 - 1;
  }

  /** Two gear meshes over the rumble of brushes and casing. Loud between compressions, held down to a groan on each one. */
  private whirr(white: number, { free, ring, pinion, reduction }: SynthState['starter']): number {
    const turn = this.spin / this.sr;
    this.ringPh = (this.ringPh + turn * ring) % TAU;
    this.motorPh = (this.motorPh + turn * reduction) % TAU;
    this.grit += (white - this.grit) * 0.012;
    const rough = 1 + 7 * this.grit;
    const r = this.ringPh;
    const m = this.motorPh;
    const teeth = Math.sin(2 * r) * 0.5 + Math.sin(3 * r + 1) * 0.55 + Math.sin(5 * r + 2) * 0.35 + Math.sin(m * pinion) * (0.6 + 0.5 * Math.sin(m)) + Math.sin(2 * m * pinion + 2) * 0.45;
    const src = white * (1 + 0.6 * Math.sin(r));
    const haze = this.casing[0].run(src) * 0.8 + this.casing[1].run(src) * 1.1 + this.casing[2].run(src) * 0.8;
    return Math.pow((1.1 * this.spin) / free, 3.6) * (teeth * rough * 0.02 + haze * 0.052);
  }

  private static at(t: Float32Array, deg: number): number {
    const x = (deg / 720) * t.length;
    const i = x | 0;
    const f = x - i;
    return t[i % t.length] * (1 - f) + t[(i + 1) % t.length] * f;
  }

  render(out: Float32Array): void {
    const s = this.s;
    if (!s) return void out.fill(0);
    const { sr } = this;
    const n = out.length;
    const cylinders = s.ex.length;

    // Phase lock: pull the audio crank towards the simulated one without audible steps.
    let err = s.theta - this.theta;
    err = ((((err + 360) % 720) + 720) % 720) - 360;
    const pull = s.omega > 20 ? Math.max(-6, Math.min(6, err * 0.05)) : 0;

    const openPipe = s.headers ? (s.silencer ? 0 : 0.75) : 1;
    const len = s.headers ? s.tone.header * sr : 0.0003 * sr;
    const canLen = s.tone.can * sr;
    this.muffle.k = 1 - Math.exp((-TAU * (1150 + 900 * s.throttle + 5200 * openPipe)) / sr);
    this.muffle2.k = 1 - Math.exp((-TAU * (2300 + 1500 * s.throttle + 7000 * openPipe)) / sr);
    const boxOpen = s.airbox ? 1 : 2.3;

    for (let i = 0; i < n; i++) {
      this.omega += (s.omega - this.omega) * 0.0012;
      const step = (this.omega * 360) / TAU / sr;
      const before = this.theta;
      this.theta += step + pull / n;
      if (this.theta >= 720) this.theta -= 720;
      if (this.theta < 0) this.theta += 720;
      const th = this.theta;
      const wrapped = th < before - 360;
      const white = this.noise();
      const hiss = this.noiseLp.run(white);

      // --- Exhaust: header pipes meeting at the collector, then the can --------
      let junction = 0;
      for (let c = 0; c < cylinders; c++) {
        const q = Synth.at(s.ex[c], th) * s.heat[c];
        // Pressure in the pipe follows flow; its slope gives the crack of blowdown.
        const dq = q - this.prev[c];
        this.prev[c] = q;
        const src = q * 9 + dq * 130 + hiss * Math.abs(q) * 2.6;
        const arrive = this.header[c].read(len);
        this.header[c].write(src - 0.42 * this.back[c].run(arrive) + 0.0001 * white);
        junction += arrive;
      }
      const canIn = junction - 0.38 * this.canLp.run(this.can.read(canLen));
      this.can.write(canIn);
      let ex = this.muffle2.run(this.muffle.run(canIn));
      ex = ex * (0.85 + 1.0 * openPipe) + this.body[0].run(canIn) * 0.8 + this.body[1].run(canIn) * 1.1 + this.body[2].run(canIn) * 0.9;
      if (this.popEnv > 1e-3) {
        const crack = white * this.popEnv * this.popEnv;
        ex += this.body[1].run(crack * 3) + this.muffle.run(crack * 2.4);
        this.popEnv *= 1 - 60 / sr;
      }

      // --- Intake: each gulp rings the airbox ----------------------------------------
      let qi = 0;
      for (let c = 0; c < cylinders; c++) qi += Synth.at(s.in[c], th);
      const suck = qi * 10 + hiss * Math.abs(qi) * (2 + 5 * s.throttle);
      const intake = (this.box[0].run(suck) * 1.6 + this.box[1].run(suck) * 0.9 + this.boxLp.run(suck) * 0.1 * boxOpen) * boxOpen;

      // --- Mechanical ----------------------------------------------------------------
      for (const t of s.ticks) {
        const crossed = wrapped ? t.at >= before || t.at < th : t.at >= before && t.at < th;
        if (crossed) this.tickEnv = Math.min(3, this.tickEnv + t.amp);
      }
      let slap = 0;
      for (const t of s.slaps) {
        if (!(wrapped ? t.at >= before || t.at < th : t.at >= before && t.at < th)) continue;
        // No two are alike: some 3 dB up or down each time.
        const amp = t.amp * Math.exp(0.45 * (this.noise() + this.noise()));
        this.slapEnv += amp * 0.5;
        this.slapTail += amp * 0.5;
      }
      if (this.slapTail > 1e-4) {
        // A crack as the run snaps tight, then the links chattering against the guides.
        const src = white * (this.slapEnv + this.slapTail);
        slap = this.linksLp.run(this.links[0].run(src) * 0.8 + this.links[1].run(src) + this.links[2].run(src) * 0.6);
        this.slapEnv *= 1 - 1250 / sr;
        this.slapTail *= 1 - 150 / sr;
      }
      let bangs = 0;
      for (let c = 0; c < cylinders; c++) {
        const f = s.fireAt[c] + 8;
        if (wrapped ? f >= before || f < th : f >= before && f < th) this.bangEnv[c] = s.bang[c];
        this.bangEnv[c] *= 1 - 420 / sr;
        bangs += this.bangEnv[c];
      }
      const tickSrc = white * this.tickEnv;
      this.tickEnv *= 1 - 1500 / sr;
      const tick = this.head[0].run(tickSrc) + this.head[1].run(tickSrc) * 0.8 + this.head[2].run(tickSrc) * 0.5;
      // A gear dropping home knocks on the same crankcase as combustion does.
      const bang = white * (bangs * (1 + 0.8 * s.cold) + this.clunkEnv * 0.9);
      this.clunkEnv *= 1 - 190 / sr;
      const thud = this.block[0].run(bang) * 1.3 + this.block[1].run(bang) * 0.9 + this.block[2].run(bang) * 0.5;

      const chain = hiss * 0.012 * Math.min(1, this.omega / 500);

      this.rattlePh += (this.omega * 1.3) / sr;
      if (this.rattlePh > 1) {
        this.rattlePh -= 1;
        this.rattleEnv = Math.max(this.rattleEnv, s.clutchRattle * (0.6 + 0.4 * Math.abs(white)));
      }
      const rattle = this.block[2].run(white * this.rattleEnv * 0.5);
      this.rattleEnv *= 1 - 260 / sr;
      const slip = hiss * s.clutchSlip * 0.05;

      const ping = this.pingR.run(white * this.pingEnv * 3);
      this.pingEnv *= 1 - 500 / sr;

      // --- Ancillaries ---------------------------------------------------------------
      // The state comes once a frame. Gliding between frames keeps the gears from chirping up and down in steps.
      this.spin += (s.starter.spin - this.spin) * 0.0007;
      const starter = this.spin > 2 ? this.whirr(white, s.starter) : 0;
      this.fanAmp += ((s.fan ? 1 : 0) - this.fanAmp) * 0.00006;
      this.fanPh = (this.fanPh + (190 * this.fanAmp) / sr) % 1;
      const fan = this.fanAmp * (hiss * 0.05 + Math.sin(this.fanPh * TAU) * 0.012);

      const top = 1 + 0.9 * s.coversOff;
      let y = ex * 0.62 + intake * 0.5 + (tick * 0.55 + slap * 0.22 + thud * 0.42 + chain) * top + rattle * 0.5 + slip + ping * 0.5 + starter + fan;

      const hp = y - this.dcX + 0.9975 * this.dcY;
      this.dcX = y;
      this.dcY = hp;
      // An idling twin is some 25 dB quieter than one at full song; squeeze that so both suit a desk speaker.
      const mag = Math.abs(hp);
      this.level += (mag - this.level) * (mag > this.level ? 0.0004 : 0.00002);
      this.gain += (s.volume - this.gain) * 0.0006;
      y = (hp * 0.42) / Math.pow(this.level + 0.004, 0.62);
      // Second harmonics let small speakers imply the bass they cannot move.
      y += 0.35 * y * Math.abs(y);
      out[i] = Math.tanh(y * 0.9) * 0.92 * this.gain;
    }
  }
}
