import { CB500 } from '../engines/cb500/spec';
import { Cams } from './cam';
import { chainSnaps, type Snap } from './chain';
import { DEG, TAU, type EngineData, type EngineSpec, type Side } from './spec';
import { allFitted, stockTune, type Controls, type Fitted, type Tune } from './tune';

const R = 287;
const P_ATM = 101325;
const T_AMB = 293;
const RHO = P_ATM / (R * T_AMB);
const AFR_ST = 14.7;
const LHV = 43.5e6;

/** Fuel evaporating in the port keeps the charge near ambient even on a hot engine. */
const T_PORT = 299;
/** Above this pressure drop an orifice is choked, so the incompressible formula is capped here. */
const DP_CHOKE = 23700;
const MOUNT_W = TAU * 6.5;
const MOUNT_Z = 0.22;
/** What the front brake does of a hard stop, and a back wheel's weight at the tread as a share of its bike's. Both estimated. */
const FRONT_BRAKE = 0.7;
const WHEEL_SHARE = 0.022;

export const BINS = 360;
export const BIN_DEG = 720 / BINS;

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Compressible flow through CdA, elliptical approximation of the St Venant curve. */
function orifice(pu: number, tu: number, pd: number, cda: number): number {
  const r = pd / pu;
  if (r >= 1) return 0;
  const psi = r <= 0.54 ? 0.68 : 0.68 * Math.sqrt(1 - ((r - 0.54) / 0.46) ** 2);
  return (cda * pu * psi) / Math.sqrt(R * tu);
}

/** Solves m' = m + a·dP − (a/b)·m'|m'| exactly, so a nearly shut throttle stays stable. */
function inertialFlow(m: number, a: number, dP: number, b: number): number {
  const r = m + a * dP;
  const q = a / b;
  return (Math.sign(r) * (Math.sqrt(1 + 4 * q * Math.abs(r)) - 1)) / (2 * q);
}

export const cylVolume = ({ crankR, rod, vClear, pistonArea }: EngineSpec, cycleDeg: number): number => {
  const c = Math.cos(cycleDeg * DEG);
  const s = Math.sin(cycleDeg * DEG);
  const down = crankR + rod - (crankR * c + Math.sqrt(rod * rod - crankR * crankR * s * s));
  return vClear + pistonArea * down;
};

const dVdTheta = ({ crankR, rod, pistonArea }: EngineSpec, cycleDeg: number): number => {
  const c = Math.cos(cycleDeg * DEG);
  const s = Math.sin(cycleDeg * DEG);
  return pistonArea * (crankR * s + (crankR * crankR * s * c) / Math.sqrt(rod * rod - crankR * crankR * s * s));
};

export interface Trace {
  p: Float32Array;
  T: Float32Array;
  phi: Float32Array;
  burn: Float32Array;
  qIn: Float32Array;
  qEx: Float32Array;
}
const newTrace = (): Trace => ({
  p: new Float32Array(BINS).fill(P_ATM),
  T: new Float32Array(BINS).fill(T_AMB),
  phi: new Float32Array(BINS),
  burn: new Float32Array(BINS),
  qIn: new Float32Array(BINS),
  qEx: new Float32Array(BINS),
});

/** Which circuit feeds the engine, as shares of the fuel delivered. */
export interface FuelSplit { pilot: number; needle: number; main: number; choke: number }

export class Cylinder {
  air = 0;
  fuel = 0;
  burnt = 0;
  T = T_AMB;
  p = P_ATM;

  portM: number;
  portFuel = 0;
  portBurnt = 0;
  portP = P_ATM;
  carbFlow = 0;
  slide = 0.0012;
  venturi = 0;

  headM: number;
  headT = T_AMB;
  headP = P_ATM;
  headFlow = 0;

  burning = false;
  burnDur = 40;
  burnQ = 0;
  xb = 0;
  sparkAt = 0;
  sparked = false;
  /** This cycle's results are in. */
  counted = false;

  /** Cycle results. */
  afr = 0;
  afrMetered = 0;
  imep = 0;
  peakP = P_ATM;
  peakAt = 0;
  lastPeak = P_ATM;
  lastPeakAt = 0;
  ve = 0;
  egt = T_AMB;
  misfire = 0;
  fired = false;
  /** 0 = wet/black, 0.5 = tan, 1 = blistered white. */
  plugColour = 0.5;
  soot = 0;
  knock = 0;
  split: FuelSplit = { pilot: 1, needle: 0, main: 0, choke: 0 };
  /** How long the injector stayed open for the last cycle, ms. */
  pulse = 0;

  work = 0;
  airIn = 0;
  fuelIn = 0;
  hc = 0;
  trace = newTrace();

  constructor(readonly index: number, { gas, vClear }: EngineSpec) {
    this.air = (P_ATM * vClear) / (R * T_AMB);
    this.portM = (P_ATM * gas.vPort) / (R * T_PORT);
    this.headM = (P_ATM * gas.vHeader) / (R * T_AMB);
  }
}

export interface EngineEvent {
  type: 'pop' | 'knock' | 'stall' | 'fire' | 'clunk';
  cyl: number;
  strength: number;
}

export interface Vib {
  /** Fore and aft and vertical bounce (mm), roll about the crank (rad), rock along the crank axis and yaw (rad). */
  x: number; y: number; roll: number; rock: number; yaw: number;
}
const still = (): Vib => ({ x: 0, y: 0, roll: 0, rock: 0, yaw: 0 });

/** 1D restriction and richness of a carburettor for the current settings. */
function richness(stock: NonNullable<EngineData['jets']>, t: Tune, i: number, fitted: Fitted) {
  const level = 1 + 0.022 * (stock.floatLevel - t.floatLevel);
  const turns = Math.max(0, t.pilotTurns[i]);
  const filter = fitted.filter && fitted.airbox ? 1 + 0.42 * t.filterClog : 0.93;
  return {
    pilot: (0.38 + 0.62 * Math.pow(turns / stock.pilotTurns, 0.75)) * Math.pow(t.slowJet / stock.slowJet, 1.3) * level,
    needle: (1 + 0.06 * (t.clip - stock.clip)) * level * filter,
    main: Math.pow(t.mainJet / stock.mainJet, 1.7) * level * filter,
  };
}

export class Engine {
  controls: Controls = { ignition: true, starter: false, throttle: 0, choke: 0, clutch: 0, load: 'free', brake: 0.5, gear: 0, foot: 0, stop: 0 };
  tune: Tune;
  fitted: Fitted;
  /** Multiplies heat-up and cool-down only, so a warm-up does not take ten real minutes. */
  thermalSpeed = 10;

  readonly cyl: Cylinder[];
  readonly cams: Cams;
  private readonly snaps: Snap[];
  collM: number;
  collT = T_AMB;
  collP = P_ATM;

  /** Crank angle in degrees over the 720° cycle; 0 = firing TDC of cylinder 1. */
  theta = 60;
  omega = 0;
  /** Clutch centre / output shaft speed, rad/s. */
  shaft = 0;
  clutchTorque = 0;
  clutchCapacity = 0;
  clutchLift = 0;
  clutchTemp = T_AMB;
  clutchSlipping = false;
  /** How long it has slipped with the lever out, s. */
  slipFor = 0;
  /** Crank turns per turn of the clutch basket. A belt drive changes it as it goes. */
  ratio: number;
  /** False while a VTEC engine runs on one valve of each pair. */
  allValves: boolean;

  tHead = T_AMB;
  tCool = T_AMB;
  tRad = T_AMB;
  tOil = T_AMB;
  coolFlow = 0;
  thermostatOpen = 0;
  fanOn = false;

  /** Speed of the starter motor as the crank would see it, rad/s. */
  starterSpin = 0;
  battery = 12.6;
  /** Speed of the tyre's tread, m/s: the bike's too on the road, only the wheel's with it in the air. */
  roadSpeed = 0;
  /** The gear the dogs are in, 0 for none. Belt drives have just the one, always in. */
  gear = 0;
  private linked = true;
  smoke = 0;
  steam = 0;

  vib = still();
  private vv = still();
  vibTrace = {
    x: new Float32Array(BINS), y: new Float32Array(BINS), roll: new Float32Array(BINS),
    rock: new Float32Array(BINS), yaw: new Float32Array(BINS),
  };
  /** Smoothed handlebar vibration, mm/s RMS. */
  shake = 0;
  private shakeAcc = 0;

  rpm = 0;
  torque = 0;
  power = 0;
  events: EngineEvent[] = [];
  running = false;

  private meanTorque = 0;
  private torqueAcc = 0;
  private torqueT = 0;
  private readonly aCarb: number;
  /**
   * Shake of all the pistons and counterweights together, as cosine and sine parts of the crank angle: first order across
   * (x) and up (y), second order likewise, and first-order moments about the middle of the crank (m).
   */
  private readonly pins = { x1c: 0, x1s: 0, y1c: 0, y1s: 0, x2c: 0, x2s: 0, y2c: 0, y2s: 0, mxc: 0, mxs: 0, myc: 0, mys: 0 };
  private seed = 0x2545f491;

  constructor(readonly spec: EngineSpec = CB500) {
    this.tune = stockTune(spec);
    this.fitted = allFitted(spec);
    this.cyl = spec.fireAt.map((_, i) => new Cylinder(i, spec));
    this.cams = new Cams(spec.valves);
    this.snaps = chainSnaps(spec, this.cams);
    this.collM = (P_ATM * spec.gas.vCollector) / (R * T_AMB);
    this.aCarb = (Math.PI / 4) * spec.carb.bore * spec.carb.bore;
    this.ratio = spec.cvt?.low ?? spec.primary;
    this.allValves = !spec.vtec;
    spec.fireAt.forEach((deg, i) => {
      const z = -spec.cylZ[i];
      const k = this.pins;
      const at = deg * DEG;
      const lean = spec.lean[i] * DEG;
      const [x, y] = [Math.sin(lean), Math.cos(lean)];
      // Half of each piston's weight is balanced on its crank web, opposite the pin. The pin is up the bore when the cylinder fires.
      const x1c = Math.cos(at) * x + 0.5 * Math.sin(at - lean);
      const x1s = Math.sin(at) * x - 0.5 * Math.cos(at - lean);
      const y1c = Math.cos(at) * y - 0.5 * Math.cos(at - lean);
      const y1s = Math.sin(at) * y - 0.5 * Math.sin(at - lean);
      k.x1c += x1c;
      k.x1s += x1s;
      k.y1c += y1c;
      k.y1s += y1s;
      k.mxc += z * x1c;
      k.mxs += z * x1s;
      k.myc += z * y1c;
      k.mys += z * y1s;
      k.x2c += Math.cos(2 * at) * x;
      k.x2s += Math.sin(2 * at) * x;
      k.y2c += Math.cos(2 * at) * y;
      k.y2s += Math.sin(2 * at) * y;
    });
  }

  private rand(): number {
    this.seed ^= this.seed << 13;
    this.seed ^= this.seed >>> 17;
    this.seed ^= this.seed << 5;
    return (this.seed >>> 0) / 4294967296;
  }

  /** Clearance with the metal at its present temperature. */
  hotLash(c: number, side: Side, k: number): number {
    const growth = side === 'ex' ? 0.1 : 0.035;
    return this.tune.lash[c][side][k] - growth * clamp((this.tHead - T_AMB) / 75, 0, 1.6);
  }

  /** Loudness of each valve closing up its lash, relative to a healthy one. */
  tick(c: number, side: Side, k: number): number {
    return this.cams.takeUpVelocity(side, this.hotLash(c, side, k)) * this.omega * 0.5;
  }

  /** Where a slack cam chain snaps tight, and how hard: nothing as long as the tensioner can hold what the cams throw at it. */
  chainSlaps(): { at: number; amp: number }[] {
    const hold = 1 - this.tune.chainWear;
    // Thick oil between links and guides softens it. Set from a recording of a CB500 warming up, where it grew by 7.5 dB.
    const hush = 1 - 0.7 * clamp((355 - this.tOil) / 50, 0, 1);
    return this.snaps.filter((s) => s.push > hold).map((s) => ({ at: s.at, amp: (s.push - hold) * hush * Math.min(3, this.omega / 125) }));
  }

  /** Butterfly angle from fully shut, rad. */
  butterfly(i: number): number {
    const { shut, perTurn } = this.spec.carb;
    const open = shut + perTurn * this.tune.idleScrew + this.tune.sync[i] + 84 * Math.pow(this.controls.throttle, 1.5);
    return clamp(open, 0, 90) * DEG;
  }

  /** Extra air the injection lets in while the engine is cold, 0 to 1. Carburetted engines have a choke lever for that. */
  get fastIdle(): number {
    return this.spec.jets ? this.controls.choke : 1 - smooth(this.tCool, 298, 338);
  }

  get advance(): number {
    const { base, rise, from, to } = this.spec.advance;
    return base + rise * smooth(this.rpm, from, to) + this.tune.timing;
  }

  advanceTime(dt: number): void {
    let left = dt;
    while (left > 1e-9) {
      const h = Math.min(left, 1 / 5000, this.omega > 1 ? DEG / this.omega : 1);
      this.step(h);
      left -= h;
    }
    this.thermal(dt);
    this.slowStats(dt);
  }

  /** A switch on the clutch lever keeps the starter dead while a gear is in. */
  get interlocked(): boolean {
    return this.gear > 0 && !this.spec.cvt && this.controls.clutch < 0.5;
  }

  /** Turn the crank by hand. Only meaningful with the engine stopped. */
  bar(deg: number): void {
    if (this.running) return;
    this.theta = (((this.theta + deg) % 720) + 720) % 720;
    this.omega = 0;
    // At this speed the charge leaks past the rings as fast as it is squeezed, so nothing pushes back.
    for (const c of this.cyl) {
      c.T = T_AMB;
      c.air = (P_ATM * cylVolume(this.spec, (this.theta - this.spec.fireAt[c.index] + 720) % 720)) / (R * T_AMB);
      c.fuel = c.burnt = 0;
    }
  }

  private step(dt: number): void {
    const { controls: ct, tune: tn, fitted: ft, spec: sp } = this;
    const w = this.omega;
    const dDeg = (w * dt) / DEG;
    let gas = 0;

    for (const c of this.cyl) gas += this.cylinderStep(c, dt, dDeg);
    this.exhaustStep(dt);

    const up = (Math.abs(w) * 2 * sp.crankR) / Math.PI;
    const cold = clamp((360 - this.tOil) / 67, 0, 1.1);
    let pk = 0;
    for (const c of this.cyl) pk = Math.max(pk, c.lastPeak);
    const fmep = (0.6e5 + 0.9e5 * Math.exp(-Math.abs(w) / 20) + 0.0045 * pk + 0.06e5 * up + 0.0011e5 * up * up) * (1 + 0.55 * cold);
    const friction = (fmep * sp.cylinders * sp.vSwept) / (4 * Math.PI) + (w > 80 ? (sp.mech.aux ?? 180) / w : 0);

    this.wallHeat += friction * Math.abs(w) * dt * 0.7;
    let starter = 0;
    if (ct.starter && ft.starter && ft.complete && !this.interlocked) {
      const free = sp.starter.free * (this.battery / 12.6);
      starter = w < free ? sp.starter.torque * (1 - w / free) : 0;
      // It pushes through a one-way clutch: never faster than the crank, and left behind once the engine fires.
      this.starterSpin = Math.min(w, this.starterSpin + (free - this.starterSpin) * dt * 12);
      this.battery += (10.4 - this.battery) * dt * 2.5;
    } else {
      this.starterSpin *= Math.exp(-dt * 7);
      this.battery += ((w > 130 ? 14.2 : 12.6) - this.battery) * dt * 1.2;
    }

    const clutch = this.clutchStep(dt);
    const drive = gas + starter - clutch / this.ratio;
    let net = drive;
    if (Math.abs(w) < 0.4 && Math.abs(drive) <= friction) {
      net = 0;
      this.omega = 0;
    } else net -= friction * (w !== 0 ? Math.sign(w) : Math.sign(drive));

    let next = this.omega + (net / sp.mech.jEngine) * dt;
    // Friction may stop the crank but never push it backwards.
    if (w !== 0 && Math.sign(next) !== Math.sign(w) && Math.abs(drive) < friction) next = 0;
    this.omega = clamp(next, -40, 1500);
    if (!ft.complete) this.omega *= Math.exp(-dt * 25);

    this.vibration(dt, gas, tn.balancerTeeth, ft.balancer);
    this.torqueAcc += (gas - friction) * dt;
    this.torqueT += dt;

    this.theta += ((w + this.omega) / 2) * dt / DEG;
    if (this.theta >= 720) this.theta -= 720;
    else if (this.theta < 0) this.theta += 720;
  }

  private cylinderStep(c: Cylinder, dt: number, dDeg: number): number {
    const { controls: ct, tune: tn, fitted: ft, spec: sp, cams, aCarb } = this;
    const { gas: g, carb } = sp;
    const i = c.index;
    let cyc = this.theta - sp.fireAt[i];
    if (cyc < 0) cyc += 720;
    const next = cyc + dDeg;

    // --- Carburettor or throttle body ------------------------------------
    const alpha = this.butterfly(i);
    let aFly = aCarb * (1 - Math.cos(alpha)) + carb.bypass + this.fastIdle * carb.chokeAir;
    let aSlide = carb.slideW ? carb.slideW * c.slide + 4e-6 : aCarb;
    if (!ft.carbs[i]) { aFly = aCarb; aSlide = aCarb; }
    const filterLoss = ft.airbox && ft.filter ? 1 / (1 + 0.05 + 3.2 * tn.filterClog * tn.filterClog) : 1;
    const cd2 = 0.92 * 0.92;
    const cda2 = cd2 / (1 / (aFly * aFly) + 1 / (aSlide * aSlide) + (1 / filterLoss - 0.6) / (aCarb * aCarb));
    c.portP = (c.portM * R * T_PORT) / g.vPort;
    const dP = clamp(P_ATM - c.portP, -DP_CHOKE, DP_CHOKE);
    c.carbFlow = inertialFlow(c.carbFlow, dt * g.runnerK, dP, 2 * RHO * cda2);
    const mc = c.carbFlow;
    c.venturi = (mc * mc) / (2 * RHO * cd2 * aSlide * aSlide);

    // CV slide: rises until the depression over it balances spring and weight.
    const lift01 = c.slide / carb.bore;
    c.slide = clamp(c.slide + dt * 0.00045 * (Math.sign(mc) * c.venturi - 420 - 520 * lift01), 0.0012, carb.bore);

    const leakCda = 0.7 * (tn.bootLeak[i] * 1e-6 + (ft.boots[i] ? 0 : 9e-5));
    const leak = leakCda > 0 ? orifice(P_ATM, T_AMB, c.portP, leakCda) : 0;

    if (mc > 0) {
      let fa = 0;
      if (sp.jets) {
        const rich = richness(sp.jets, tn, i, ft);
        const wPilot = 1 - 0.93 * smooth(lift01, 0.05, 0.34);
        const wMain = smooth(lift01, 0.55, 0.98) * 0.92;
        const wNeedle = Math.max(0, 1 - wPilot - wMain);
        const fPilot = (wPilot * rich.pilot) / 13.1;
        const fNeedle = (wNeedle * rich.needle) / 13.9;
        const fMain = (wMain * rich.main) / 12.7;
        const fChoke = (ct.choke * 0.95 * (0.25 + 0.75 * wPilot)) / 13.1;
        if (ft.carbs[i]) {
          fa = fPilot + fNeedle + fMain + fChoke;
          const k = Math.min(1, dt * 9);
          c.split.pilot += (fPilot / fa - c.split.pilot) * k;
          c.split.needle += (fNeedle / fa - c.split.needle) * k;
          c.split.main += (fMain / fa - c.split.main) * k;
          c.split.choke += (fChoke / fa - c.split.choke) * k;
        }
      } else if (ft.carbs[i] && ft.injectors[i]) fa = this.metered(i);
      const vap = this.evaporation;
      const df = mc * fa * dt;
      c.fuelIn += df;
      c.portFuel += df * vap;
      c.portM += (mc + mc * fa * vap) * dt;
      if (fa > 0) {
        const total = mc + leak;
        c.afrMetered += (total / (mc * fa) - c.afrMetered) * Math.min(1, dt * 6);
      }
    } else {
      const out = Math.max(mc * dt, -c.portM * 0.3);
      const f = 1 + out / c.portM;
      c.portFuel *= f;
      c.portBurnt *= f;
      c.portM += out;
    }
    c.portM += leak * dt;

    // --- Valves ------------------------------------------------------------
    let m = c.air + c.fuel + c.burnt;
    const V = cylVolume(sp, cyc);
    c.p = (m * R * c.T) / V;
    const sideArea = (side: Side): number => {
      const v = sp.valves[side];
      let a = 0;
      for (const k of sp.pair) {
        if (k && !this.allValves) break;
        const l = cams.valveLift(side, cyc, this.hotLash(i, side, k));
        a += Math.min(Math.PI * v.dia * l * 1e-3, 0.62 * v.dia * v.dia);
      }
      return a * g.cd;
    };
    const aIn = sideArea('in');
    const aEx = sideArea('ex');
    const mBefore = m;
    let eIn = 0;
    let out = 0;
    let qIn = 0;
    let qEx = 0;
    const cap = (pu: number, pd: number, vol: number, T: number) => (0.45 * (pu - pd) * vol) / (R * T);

    if (aIn > 0) {
      if (c.portP > c.p) {
        const dm = Math.min(orifice(c.portP, T_PORT, c.p, aIn) * dt, cap(c.portP, c.p, Math.min(V, g.vPort), T_PORT));
        const ff = c.portFuel / c.portM;
        const fb = c.portBurnt / c.portM;
        c.fuel += dm * ff;
        c.burnt += dm * fb;
        c.air += dm * (1 - ff - fb);
        c.airIn += dm * (1 - ff - fb);
        c.portFuel -= dm * ff;
        c.portBurnt -= dm * fb;
        c.portM -= dm;
        eIn += dm * (1005 * (T_PORT + 0.09 * (this.tHead - T_PORT)) - 718 * c.T);
        qIn = dm / dt;
      } else if (c.p > c.portP) {
        const dm = Math.min(orifice(c.p, c.T, c.portP, aIn) * dt, cap(c.p, c.portP, Math.min(V, g.vPort), c.T));
        out += dm;
        c.portM += dm;
        c.portFuel += (dm * c.fuel) / m;
        c.portBurnt += (dm * c.burnt) / m;
        c.airIn -= (dm * c.air) / m;
        qIn = -dm / dt;
      }
    }
    const openPlug = !ft.plug[i];
    const leakA = tn.blowby[i] * 1e-6 + 0.12e-6 + (openPlug ? 7e-5 : 0);
    if (leakA > 0 && c.p > P_ATM) {
      out += Math.min(orifice(c.p, c.T, P_ATM, leakA) * dt, cap(c.p, P_ATM, V, c.T));
    } else if (openPlug) {
      const dm = Math.min(orifice(P_ATM, T_AMB, c.p, leakA) * dt, cap(P_ATM, c.p, V, T_AMB));
      c.air += dm;
      eIn += dm * (1005 * T_AMB - 718 * c.T);
    }
    if (aEx > 0) {
      if (c.p > c.headP) {
        const dm = Math.min(orifice(c.p, c.T, c.headP, aEx) * dt, cap(c.p, c.headP, Math.min(V, g.vHeader), c.T));
        out += dm;
        c.headT += ((dm * (1.3 * c.T - c.headT)) / (c.headM + dm));
        c.headT = Math.min(c.headT, 1500);
        c.headM += dm;
        // Hot gas scrubbing the exhaust port is a big share of what the coolant carries away.
        this.wallHeat += dm * 1100 * 0.16 * Math.max(0, c.T - this.tHead);
        if (!c.fired) c.hc += (dm * c.fuel) / m;
        c.egt += (c.T - c.egt) * Math.min(1, (dm / g.charge) * 0.5);
        qEx = dm / dt;
      } else {
        const dm = Math.min(orifice(c.headP, c.headT, c.p, aEx) * dt, cap(c.headP, c.p, Math.min(V, g.vHeader), c.headT));
        c.burnt += dm;
        c.headM -= dm;
        eIn += dm * (1100 * c.headT - 800 * c.T);
        qEx = -dm / dt;
      }
    }
    if (out > 0) {
      const f = Math.max(0.05, 1 - out / m);
      c.air *= f;
      c.fuel *= f;
      c.burnt *= f;
    }
    m = c.air + c.fuel + c.burnt;

    // --- Combustion ------------------------------------------------------
    const adv = this.advance;
    const sparkDeg = 720 - adv;
    if (cyc < 360 && c.sparked && cyc > 60) c.sparked = false;
    let heat = 0;
    if (!c.sparked && cyc >= sparkDeg) {
      c.sparked = true;
      this.ignite(c, m, cyc);
    }
    if (c.burning) {
      let since = cyc - c.sparkAt;
      if (since < -360) since += 720;
      const x = since / c.burnDur;
      // A crank kicked backwards by its own compression must not put the fire out again.
      const xb = x >= 1 ? 1 : Math.max(c.xb, 1 - Math.exp(-5 * x * x * x));
      const dx = xb - c.xb;
      c.xb = xb;
      heat = c.burnQ * dx;
      const f = Math.min(c.fuel, (c.burnQ / LHV) * dx);
      const a = Math.min(c.air, f * AFR_ST);
      c.fuel -= f;
      c.air -= a;
      c.burnt += f + a;
      if (x >= 1) c.burning = false;
    }

    // --- Energy ------------------------------------------------------------
    const cv = 718 + 0.16 * (c.T - 300) + (c.burnt / m) * 90;
    const pbar = c.p / 1000;
    const gasSpeed = 2.4 * ((Math.abs(this.omega) * sp.crankR * 2) / Math.PI) + 2 + (c.burning ? 0.0028 * Math.max(0, c.T - 700) : 0);
    const hWall = 2.6 * Math.pow(sp.bore, -0.2) * Math.pow(pbar, 0.8) * Math.pow(Math.max(200, c.T), -0.55) * Math.pow(gasSpeed, 0.8);
    const area = 2.3 * sp.pistonArea + (4 * V) / sp.bore;
    const qWall = hWall * area * (c.T - (this.tHead + 45)) * dt;
    this.wallHeat += qWall;

    const dV = dVdTheta(sp, cyc) * dDeg * DEG;
    const work = c.p * dV;
    c.T += (heat - qWall - work + eIn - out * R * c.T) / (Math.max(m, 1e-7) * cv);
    c.T = clamp(c.T, 180, 3200);
    c.p = (m * R * c.T) / cylVolume(sp, next >= 720 ? next - 720 : next);
    if (m <= 0 || mBefore <= 0) c.air = 1e-6;

    c.work += (c.p - P_ATM) * dV;
    if (c.p > c.peakP) {
      c.peakP = c.p;
      c.peakAt = cyc > 360 ? cyc - 720 : cyc;
    }
    // While it slows down the crank falls a hair short of `next`, and would pass the end of the cycle twice.
    if (cyc > 60 && cyc < 300) c.counted = false;
    if (!c.counted && cyc < 360 && next >= 360) {
      c.counted = true;
      c.imep = c.work / sp.vSwept;
      c.lastPeak = c.peakP;
      c.lastPeakAt = c.peakAt;
      c.peakP = 0;
      c.ve = c.airIn / (RHO * sp.vSwept);
      c.airIn = 0;
      c.work = 0;
      if (sp.injection) c.pulse = (1000 * c.fuelIn) / (sp.injection.flow * this.injectorFlow(i));
      c.fuelIn = 0;
    }

    const bin = (this.theta / BIN_DEG) | 0;
    const tr = c.trace;
    tr.p[bin] = c.p;
    tr.T[bin] = c.T;
    tr.phi[bin] = c.air > 1e-7 ? (c.fuel * AFR_ST) / c.air : 0;
    tr.burn[bin] = c.burning ? c.xb : c.burnt / m > 0.6 ? 1 : 0;
    tr.qIn[bin] = qIn;
    tr.qEx[bin] = qEx;

    return (c.p - P_ATM) * dVdTheta(sp, cyc);
  }

  private wallHeat = 0;

  /** Share of the metered fuel that turns to vapour at the present engine temperature. */
  get evaporation(): number {
    return 0.5 + 0.5 * smooth(this.tHead, 285, 335);
  }

  /** What an injector passes against a healthy one at full pressure. */
  private injectorFlow(i: number): number {
    return Math.max(0.01, Math.sqrt(this.tune.fuelPressure) * (1 - this.tune.injector[i]));
  }

  /** Fuel to air ratio out of the injectors. The computer adds what it expects to stay wet on a cold port wall. */
  private metered(i: number): number {
    const expected = this.tune.coolantSensor === 'cold' ? Math.min(0.76, this.evaporation) : this.evaporation;
    const afr = this.rpm < 600 ? 12.2 : 13.6 - 0.8 * smooth(this.controls.throttle, 0.35, 0.75);
    return this.injectorFlow(i) / (afr * expected);
  }

  private ignite(c: Cylinder, m: number, cyc: number): void {
    const { controls: ct, fitted: ft } = this;
    c.fired = false;
    c.burning = false;
    c.xb = 0;
    c.sparkAt = cyc;
    if (c.air < 1e-7) return;
    const phi = (c.fuel * AFR_ST) / c.air;
    c.afr = phi > 0.02 ? AFR_ST / phi : 99;
    const residual = c.burnt / m;
    const limiter = this.rpm > this.spec.revLimit;
    const spark = ct.ignition && ft.spark && ft.plug[c.index] && !limiter && Math.abs(this.omega) > 7;
    if (this.omega > 12) {
      const target = smooth(phi, 1.5, 0.68);
      c.plugColour += (target - c.plugColour) * 0.0035;
      c.soot = clamp(c.soot + (phi > 1.55 ? 0.0012 * (phi - 1.55) : -0.002), 0, 1);
    }
    // Lean and rich limits, tightened by leftover exhaust gas, fouling and weak compression.
    const dil = Math.max(0, residual - 0.18);
    const lean = smooth(phi, 0.6 + 0.75 * dil, 0.76 + 0.95 * dil);
    const rich = 1 - smooth(phi, 1.75 - dil, 2.35 - dil);
    const squeeze = smooth(c.p, 0.9e5, 2.4e5);
    // The pulse generator gets too weak to trigger a decent spark once the engine is lugged this low.
    const lug = ct.starter ? 1 : smooth(this.rpm, 260, 520);
    const chance = lean * rich * squeeze * lug * (1 - 0.75 * c.soot);
    if (!spark || this.rand() > chance) {
      // Rolling along on a shut throttle there is next to nothing to light. That is no fault.
      if (this.controls.throttle > 0.02 || this.rpm < 2 * this.spec.idle.target) c.misfire += (1 - c.misfire) * 0.08;
      return;
    }
    c.misfire *= 0.92;
    c.fired = true;
    c.burning = true;
    const speed = clamp(1 - 2.4 * (phi - 1.12) ** 2, 0.36, 1);
    const wander = 1 + (this.rand() - 0.5) * (0.1 + 0.9 * (1 - lean * rich) + 0.55 * dil);
    c.burnDur = ((44 + 0.0016 * this.rpm) / speed) * (1 + 0.9 * residual) * wander;
    const burnable = Math.min(c.fuel, c.air / AFR_ST);
    const richLoss = phi > 1.25 ? 1 - 0.18 * (phi - 1.25) : 1;
    c.burnQ = burnable * LHV * 0.96 * richLoss;
    this.events.push({ type: 'fire', cyl: c.index, strength: c.p / 1e6 });

    const heatIndex = (this.tHead - 360) / 45 + (this.tune.timing - 4) / 6 + (0.98 - phi) * 4;
    const knock = clamp((c.p / this.spec.knockP) * (1 + heatIndex) - 1.12, 0, 1);
    c.knock += (knock - c.knock) * 0.2;
    if (knock > 0.05 && this.rand() < 0.7) this.events.push({ type: 'knock', cyl: c.index, strength: knock });
  }

  private exhaustStep(dt: number): void {
    const ft = this.fitted;
    const g = this.spec.gas;
    this.collP = (this.collM * R * this.collT) / g.vCollector;
    for (const c of this.cyl) {
      c.headP = (c.headM * R * c.headT) / g.vHeader;
      const down = ft.headers ? this.collP : P_ATM;
      const rho = P_ATM / (R * c.headT);
      const cda = g.headerCda;
      c.headFlow = inertialFlow(c.headFlow, dt * g.headerK, clamp(c.headP - down, -4e4, 4e4), 2 * rho * cda * cda);
      const dm = clamp(c.headFlow * dt, -c.headM * 0.2, c.headM * 0.4);
      c.headM -= dm;
      this.collM += dm;
      if (dm > 0) this.collT += (dm * (c.headT * 0.92 - this.collT)) / (this.collM + dm);
      c.headT += (this.tHead + 60 - c.headT) * dt * 1.6;

      // Unburnt charge from a misfire lights off in the pipe on the next hot cycle.
      if (c.hc > g.popFuel && c.fired && c.headT > 720 && this.rand() < dt * 9) {
        this.events.push({ type: 'pop', cyl: c.index, strength: clamp((c.hc / g.popFuel) * 0.275, 0.2, 1) });
        c.headP *= 1.4;
        c.headT = Math.min(1500, c.headT + 250);
        c.hc = 0;
      }
      c.hc *= Math.exp(-dt * 2.4);
    }
    const cda = ft.headers && ft.silencer ? g.silencerCda : g.openCda;
    if (this.collP > P_ATM) this.collM -= Math.min(orifice(this.collP, this.collT, P_ATM, cda) * dt, this.collM * 0.2);
    else this.collM += Math.min(orifice(P_ATM, T_AMB, this.collP, cda) * dt, this.collM * 0.2);
  }

  /** Lever travel → how far the lifter pushes the pressure plate off, mm. */
  liftFor(lever: number): number {
    const { clutch } = this.spec;
    if (!clutch) return 0;
    const travel = lever * 60 - this.tune.freePlay - this.tune.plateWear * 14;
    return clamp((travel / 43) * clutch.maxLift, 0, 2.1);
  }

  /** Sets how much a lever clutch can hold and returns the drag of its oily plates. */
  private plates(cl: NonNullable<EngineData['clutch']>, fade: number, slip: number): number {
    const { tune: tn, fitted: ft } = this;
    this.clutchLift = this.liftFor(this.controls.clutch);
    // Judder spring and plate waviness spread the bite over the first part of the lift.
    const engage = 1 - smooth(this.clutchLift, 0.04, 0.86);
    const worn = 1 - 0.75 * smooth(tn.plateWear, 0.15, 0.6);
    const clamped = cl.clampN * tn.springs * worn * engage;
    const faces = 2 * cl.frictionPlates;
    this.clutchCapacity = ft.clutch ? cl.mu * fade * clamped * cl.reff * faces : 0;
    const coldOil = clamp((350 - this.tOil) / 60, 0, 1);
    const gap = 0.12 + this.clutchLift;
    return ft.clutch ? clamp((0.0032 * (1 + 5 * coldOil) * slip) / gap, -4, 4) : 0;
  }

  /**
   * Rollers squeeze the front pulley as revs rise and the belt climbs it; a spring at the back pulls the other way.
   * Between them they hold the engine near one speed while the scooter gathers pace.
   */
  private belt(dt: number, b: NonNullable<EngineData['cvt']>): void {
    const { tune: tn } = this;
    const hold = (b.shift[0] + (b.shift[1] - b.shift[0]) * this.controls.throttle) / Math.sqrt(tn.rollers);
    // A worn belt is narrower, so it sits low in the front pulley and never reaches the top ratio.
    const high = b.high * (1 + 0.4 * tn.beltWear);
    this.ratio = clamp(this.ratio - clamp((this.rpm - hold) / 700, -1, 1) * 1.8 * dt, high, b.low);
  }

  /** Sets how much the centrifugal clutch can hold at this pulley speed. */
  private shoes(b: NonNullable<EngineData['cvt']>, fade: number, pulley: number): void {
    const { tune: tn, fitted: ft } = this;
    const worn = 1 - 0.94 * smooth(tn.plateWear, 0.4 * b.lining, 0.65 * b.lining);
    const bite = b.bite * b.bite * tn.springs * (1 + 0.1 * tn.plateWear);
    this.clutchCapacity = ft.clutch ? b.grip * fade * worn * Math.max(0, pulley * pulley - bite) : 0;
  }

  private clutchStep(dt: number): number {
    const { controls: ct, spec: sp } = this;
    const { mech } = sp;
    const fade = 1 - 0.45 * smooth(this.clutchTemp, 440, 640);
    if (sp.cvt) this.belt(dt, sp.cvt);
    const primary = this.ratio;
    const wb = this.omega / primary;
    const slip = wb - this.shaft;
    let drag = 0;
    if (sp.cvt) this.shoes(sp.cvt, fade, wb);
    else if (sp.clutch) drag = this.plates(sp.clutch, fade, slip);

    const road = ct.load === 'road';
    const gear = ct.load === 'dyno' ? 0 : sp.cvt ? 1 : ct.gear;
    if (gear !== this.gear || this.fitted.drive !== this.linked) this.change(gear);
    const gearing = this.gearing(gear);
    const v = this.roadSpeed;
    const { rolling } = this;
    const [roll, air] = road ? [38, 0.6 * sp.dragArea] : [3, 0.01];
    const grip = (road ? FRONT_BRAKE : 0) + (this.fitted.rearBrake ? 1 - FRONT_BRAKE : 0);
    const resist = Math.sign(v) * (roll + ct.stop * 8.5 * sp.bikeMass * grip) + air * v * Math.abs(v);
    let load = 0.12 * Math.sign(this.shaft) + 0.0012 * this.shaft;
    let j = mech.jShaft;
    if (gearing) {
      j += rolling / (gearing * gearing);
      load += resist / gearing;
    }
    if (ct.load === 'dyno') load += (sp.dyno ?? 0.00062) * ct.brake * this.shaft * Math.abs(this.shaft);
    const jb = mech.jEngine * primary * primary;
    // Torque that would bring both sides to the same speed within this step.
    const lock = (slip / dt + load / j) / (1 / jb + 1 / j);
    const t = clamp(lock, -this.clutchCapacity, this.clutchCapacity) + (Math.abs(lock) > this.clutchCapacity ? drag : 0);
    this.clutchSlipping = Math.abs(slip) > 1.5;
    this.slipFor = this.clutchSlipping && ct.clutch < 0.2 ? this.slipFor + dt : 0;
    this.clutchTorque += (t - this.clutchTorque) * Math.min(1, dt * 300);
    this.clutchTemp += (Math.abs(t * slip) * dt) / 700;
    this.clutchTemp += (this.tOil - this.clutchTemp) * dt * 0.06;

    const free = this.shaft + ((t - load) / j) * dt;
    this.shaft = Math.sign(free) !== Math.sign(this.shaft) && Math.abs(t) < Math.abs(load) ? 0 : free;
    if (gearing) this.roadSpeed = this.shaft / gearing;
    else {
      const coast = v - (resist / rolling) * dt;
      this.roadSpeed = Math.sign(coast) === Math.sign(v) ? coast : 0;
    }
    return t;
  }

  /** What has to speed up with the tyre, kg: the bike and its rider, or the wheel on its own. */
  private get rolling(): number {
    return this.spec.bikeMass * (this.controls.load === 'road' ? 1 : WHEEL_SHARE);
  }

  /** Turns of the shaft per metre of road, rad/m. 0 in neutral, or with nothing to turn the wheel. */
  gearing(gear: number): number {
    const { ratios = [1], finalDrive, wheelR } = this.spec;
    return gear && this.fitted.drive ? (ratios[gear - 1] * finalDrive) / wheelR : 0;
  }

  /** Speed of the shaft that comes out of the gearbox, rad/s. In neutral only the wheel can turn it. */
  get output(): number {
    const { ratios, finalDrive, wheelR } = this.spec;
    if (!ratios) return this.shaft;
    if (this.gear) return this.shaft / ratios[this.gear - 1];
    return this.fitted.drive ? (this.roadSpeed * finalDrive) / wheelR : 0;
  }

  /** The dogs drop in and bring shaft and bike to one speed at once. The clutch has to make up the rest. */
  private change(gear: number): void {
    const { mech } = this.spec;
    const { rolling } = this;
    this.linked = this.fitted.drive;
    const g = this.gearing((this.gear = gear));
    if (!g) return;
    const apart = this.shaft - this.roadSpeed * g;
    this.roadSpeed = (rolling * this.roadSpeed + mech.jShaft * g * this.shaft) / (rolling + mech.jShaft * g * g);
    this.shaft = this.roadSpeed * g;
    if (!this.spec.cvt) this.events.push({ type: 'clunk', cyl: 0, strength: clamp(Math.abs(apart) / 70, 0.2, 1) });
  }

  private vibration(dt: number, gas: number, balTeeth: number, balFitted: boolean): void {
    const w2 = this.omega * this.omega;
    const th = this.theta * DEG;
    const { crankR, rod, mech, teeth } = this.spec;
    const { pins } = this;
    const mrw = mech.recip * crankR * w2;
    // A 180° twin or a flat-crank four cancels its first order and adds up its second. A 90° V on shared pins cancels
    // its first order in the counterweights. The 180° cranks leave a rocking couple, except the four's, which is symmetrical.
    const at = (c: number, s: number, a: number) => c * Math.cos(a) + s * Math.sin(a);
    const second = crankR / rod;
    const fx = mrw * (at(pins.x1c, pins.x1s, th) + second * at(pins.x2c, pins.x2s, 2 * th));
    const fy = mrw * (at(pins.y1c, pins.y1s, th) + second * at(pins.y2c, pins.y2s, 2 * th));
    // The balancer shaft carries what the webs leave over, as long as it is in time.
    const bal = teeth.balancer && balFitted ? 1 : 0;
    const balAt = th + (teeth.balancer ? balTeeth / teeth.balancer : 0) * TAU;
    const mRock = mrw * (at(pins.myc, pins.mys, th) - bal * at(pins.myc, pins.mys, balAt));
    const mYaw = mrw * (at(pins.mxc, pins.mxs, th) - bal * at(pins.mxc, pins.mxs, balAt));
    const mRoll = -(gas - this.meanTorque);

    const k = MOUNT_W * MOUNT_W;
    const d = 2 * MOUNT_Z * MOUNT_W;
    const { vib: x, vv: v } = this;
    v.x += ((fx / mech.mass) * 1000 - k * x.x - d * v.x) * dt;
    v.y += ((fy / mech.mass) * 1000 - k * x.y - d * v.y) * dt;
    v.roll += (mRoll / mech.iRoll - k * x.roll - d * v.roll) * dt;
    v.rock += (mRock / mech.iRock - k * x.rock - d * v.rock) * dt;
    v.yaw += (mYaw / mech.iRock - k * x.yaw - d * v.yaw) * dt;
    x.x += v.x * dt;
    x.y += v.y * dt;
    x.roll += v.roll * dt;
    x.rock += v.rock * dt;
    x.yaw += v.yaw * dt;
    const bin = (this.theta / BIN_DEG) | 0;
    this.vibTrace.x[bin] = x.x;
    this.vibTrace.y[bin] = x.y;
    this.vibTrace.roll[bin] = x.roll;
    this.vibTrace.rock[bin] = x.rock;
    this.vibTrace.yaw[bin] = x.yaw;
    const arm = 220;
    this.shakeAcc += (v.x * v.x + v.y * v.y + arm * arm * (v.roll * v.roll + v.rock * v.rock + v.yaw * v.yaw)) * dt;
  }

  private thermal(dtReal: number): void {
    const { tune: tn, fitted: ft } = this;
    const { thermo, cooling } = this.spec;
    const dt = dtReal * this.thermalSpeed;
    const q = this.wallHeat / Math.max(1e-6, dtReal);
    this.wallHeat = 0;
    const stat =
      tn.thermostat === 'open' ? 1
      : tn.thermostat === 'closed' ? 0
      : smooth(this.tCool - 273, thermo.opens, thermo.full);
    this.thermostatOpen = stat;
    const c = this.tCool - 273;
    if (c > thermo.fanOn) this.fanOn = true;
    if (c < thermo.fanOff) this.fanOn = false;
    const fan = this.fanOn && tn.fan && ft.fan && ft.radiator;
    this.coolFlow = ft.waterPump && ft.radiator ? clamp(this.rpm / 5000, 0, 1.3) * tn.coolant : 0;
    const air = 22 + (fan ? 120 : 0) + (this.controls.load === 'road' ? 26 * Math.abs(this.roadSpeed) : 0) + (this.controls.load === 'dyno' ? 520 : 0);
    const size = cooling.mass ?? 1;
    const uaCool = 40 * size + cooling.jacket * Math.min(1, this.coolFlow * 2.5) * tn.coolant;
    const uaRad = ft.radiator ? air * cooling.radiator * tn.coolant : 0;
    const uaLoop = cooling.loop * stat * this.coolFlow;

    const n = Math.max(1, Math.ceil(dt / 0.05));
    const h = dt / n;
    for (let k = 0; k < n; k++) {
      const headToCool = uaCool * (this.tHead - this.tCool);
      const loop = uaLoop * (this.tCool - this.tRad);
      const oil = 45 * size * (this.tHead - this.tOil);
      this.tHead += ((q - headToCool - oil - 3 * size * (this.tHead - T_AMB)) / (6000 * size)) * h;
      this.tCool += ((headToCool - loop - 2 * size * (this.tCool - T_AMB)) / (4500 * size)) * h;
      this.tRad += ((loop - uaRad * (this.tRad - T_AMB)) / (4200 * size)) * h;
      this.tOil += ((oil - 6 * size * (this.tOil - T_AMB)) / (5600 * size)) * h;
    }
    this.tHead = clamp(this.tHead, T_AMB, 520);
    this.tCool = clamp(this.tCool, T_AMB, 405);
  }

  private slowStats(dt: number): void {
    const k = Math.min(1, dt * 9);
    this.rpm += ((this.omega * 60) / TAU - this.rpm) * Math.min(1, dt * 16);
    const { vtec } = this.spec;
    if (vtec) this.allValves = this.tune.vtec === 'on' || (this.tune.vtec === 'ok' && this.rpm > (this.allValves ? vtec.off : vtec.on));
    const t = this.torqueT > 0 ? this.torqueAcc / this.torqueT : 0;
    this.torqueAcc = 0;
    this.torqueT = 0;
    this.meanTorque += (t - this.meanTorque) * k;
    this.torque = this.meanTorque;
    this.power = this.torque * this.omega;
    const was = this.running;
    this.running = this.fitted.complete && this.omega > (was ? 28 : 70) && (was || this.cyl.some((c) => c.fired));
    if (was && !this.running) this.events.push({ type: 'stall', cyl: 0, strength: 1 });
    this.shake += (Math.sqrt(this.shakeAcc / Math.max(dt, 1e-6)) - this.shake) * Math.min(1, dt * 3);
    this.shakeAcc = 0;

    let soot = 0;
    for (const c of this.cyl) soot += c.fired && this.running ? smooth(AFR_ST / Math.max(c.afr, 1), 1.35, 1.9) / this.cyl.length : 0;
    this.smoke += (soot - this.smoke) * k * 0.3;
    this.steam += ((this.running ? 1 - smooth(this.collT, 420, 620) : 0) - this.steam) * k * 0.2;
  }

  preheat(): void {
    this.tHead = 366;
    this.tCool = 360;
    this.tRad = 330;
    this.tOil = 358;
  }

  coolDown(): void {
    this.tHead = this.tCool = this.tRad = this.tOil = this.clutchTemp = T_AMB;
  }
}
