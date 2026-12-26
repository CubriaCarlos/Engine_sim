import * as T from 'three';
import { Engine, BIN_DEG, type Vib } from './sim/engine';
import { DEG, TAU } from './sim/spec';
import { allFitted, type Fitted } from './sim/tune';
import type { EngineModel } from './engines';
import type { Assembly, View } from './scene/assembly';
import { Flows } from './scene/flows';
import { CENTRE, MM, stand, type Stage } from './scene/stage';

/** `cyl` is the cylinders the part serves: one row's, or all of them. */
type Loss = (f: Fitted, cyl: number[]) => void;
const each = (key: 'boots' | 'carbs' | 'injectors' | 'plug'): Loss => (f, cyl) => cyl.forEach((c) => (f[key][c] = false));

/** What the engine loses while a part is on the bench. Vital parts stop the crank and are not listed. */
const WITHOUT: Record<string, Loss> = {
  airbox: (f) => (f.airbox = false),
  filter: (f) => (f.filter = false),
  boots: each('boots'),
  injectors: each('injectors'),
  headers: (f) => (f.headers = false),
  silencer: (f) => (f.silencer = false),
  radiator: (f) => (f.radiator = false),
  fan: (f) => (f.fan = false),
  balancer: (f) => (f.balancer = false),
  plugs: each('plug'),
  ...group(['carbs', 'carbTops', 'floatBowls', 'carbGuts'], each('carbs')),
  ...group(['waterPump', 'thermostat', 'bottomHose', 'jacketPipe'], (f) => (f.waterPump = false)),
  ...group(['plugLeads', 'pulseRotor'], (f) => (f.spark = false)),
  ...group(['rotor', 'starterGears', 'starterMotor'], (f) => (f.starter = false)),
  ...group(['primaryGear', 'basket', 'plates', 'clutchCentre', 'pressurePlate', 'lifterPlate', 'driveFace', 'variator', 'belt', 'drivenPulley', 'clutchShoes', 'clutchBell', 'finalGears', 'mainshaft'], (f) => (f.clutch = false)),
  ...group(['countershaft', 'shiftForks', 'frontSprocket', 'chain', 'rearSprocket', 'rearWheel'], (f) => (f.drive = false)),
  ...group(['gearPedal', 'shiftShaft'], (f) => (f.gearPedal = false)),
  ...group(['brakePedal', 'rearBrake'], (f) => (f.rearBrake = false)),
};
function group(ids: string[], edit: Loss): Record<string, Loss> {
  return Object.fromEntries(ids.map((id) => [id, edit]));
}
const COVERS = ['headCover', 'rightCover', 'leftCover'];
const OIL_PARTS = ['oilPan', 'strainer', 'oilFilter', 'oilPump'];

const TAN = new T.Color(0xb98a5a);
const SOOT = new T.Color(0x1d1a18);
const WHITE = new T.Color(0xf6f5f1);

/** Limits a displacement softly so an exaggerated shake never throws the engine off its stand. */
const soft = (x: number, max: number) => max * Math.tanh(x / max);

/** The engine on its stand: physics, model and the slowed-down eye that watches it. */
export class Bench {
  readonly engine: Engine;
  readonly model: Assembly;
  readonly flows: Flows;
  /** Picture speed. Physics and sound always run in real time. */
  slow = 1 / 50;
  shakeScale = 1;
  magnify = 1;
  explode = 0;
  private eye: number;
  private clutch = 0;
  private pulley = 0;
  private output = 0;
  private wheel = 0;
  private drum = 0.5;
  private starter = 0;
  private fan = 0;
  private fanSpeed = 0;
  private aim: number | null = null;
  private readonly pivot = new T.Group();

  constructor(readonly stage: Stage, readonly def: EngineModel) {
    this.engine = new Engine(def.spec);
    this.model = def.build();
    this.eye = this.engine.theta * DEG;
    this.model.root.scale.setScalar(MM);
    this.pivot.position.set(...CENTRE);
    this.model.case.position.copy(this.pivot.position).negate();
    this.pivot.add(this.model.case);
    this.model.root.add(this.pivot);
    stage.scene.add(this.model.root, stand(this.model.L.PROPS));
    this.flows = new Flows(this.model);
    this.model.onchange = () => this.refit();
  }

  /** Visible position in the 720° cycle, degrees. */
  get theta(): number {
    return ((((this.eye / DEG) % 720) + 720) % 720);
  }

  get coversOff(): number {
    const covers = [...this.model.parts.values()].filter((p) => COVERS.includes(p.base));
    return covers.filter((p) => p.look === 'off').length / covers.length;
  }

  get missingVital(): string | null {
    for (const p of this.model.parts.values()) if (p.spec.vital && p.look === 'off') return p.spec.name;
    return null;
  }

  get dryOil(): boolean {
    return OIL_PARTS.some((id) => !this.model.fitted(id));
  }

  private refit(): void {
    const f = allFitted(this.def.spec);
    for (const p of this.model.parts.values()) {
      if (p.look !== 'off') continue;
      if (p.spec.vital) f.complete = false;
      WITHOUT[p.base]?.(f, p.bank?.L.CYL ?? this.model.L.CYL);
    }
    this.engine.fitted = f;
  }

  /** Turns the crank by hand. */
  bar(deg: number): void {
    if (this.engine.omega !== 0) return;
    this.engine.bar(deg);
    this.eye += deg * DEG;
  }

  /** Winds the crank forwards to a cycle angle, as with a spanner on the crank bolt. */
  turnTo(deg: number): void {
    if (this.engine.omega === 0) this.aim = deg;
  }

  step(dt: number): void {
    const e = this.engine;
    e.advanceTime(dt);
    const dtEye = dt * this.slow;
    if (e.omega !== 0) {
      this.aim = null;
      this.eye += e.omega * dtEye;
      if (this.slow === 1) this.eye += this.behind() * Math.min(1, dt * 20);
    } else {
      this.eye += this.behind() * Math.min(1, dt * 5);
      if (this.aim !== null) {
        const left = (((this.aim - e.theta) % 720) + 720) % 720;
        if (left < 0.05 || left > 719.95) this.aim = null;
        else this.bar(Math.min(left, 260 * dt));
      }
    }

    this.clutch += e.shaft * dtEye;
    this.pulley += (e.omega / e.ratio) * dtEye;
    this.output += e.output * dtEye;
    // The chain keeps them together. Without it the wheel rolls on by itself.
    if (e.fitted.drive) this.wheel = this.output / e.spec.finalDrive;
    else this.wheel += (e.roadSpeed / e.spec.wheelR) * dtEye;
    const drum = e.gear ? e.gear - 1 : 0.5;
    this.drum += Math.sign(drum - this.drum) * Math.min(Math.abs(drum - this.drum), dt * 7);
    if (e.gear) this.clutch += this.model.dogs(e.gear, this.clutch, -this.output) * Math.min(1, dt * 25);
    this.starter += e.starterSpin * dtEye;
    this.fanSpeed += ((e.fanOn && e.tune.fan && e.fitted.fan ? 24 : 0) - this.fanSpeed) * Math.min(1, dt * 1.5);
    this.fan += this.fanSpeed * dt;

    const v = this.look();
    for (const f of this.model.animate) f(v);
    this.model.step(dt, this.explode);
    this.flows.lastScale = this.stage.pointScale;
    this.flows.update(e, v, dtEye, dt, this.stage.pointScale);
    this.shake();
    this.model.plugTips.forEach((m, i) => {
      const c = e.cyl[i].plugColour;
      m.color.copy(TAN).lerp(c < 0.5 ? SOOT : WHITE, Math.abs(c - 0.5) * 2);
    });
  }

  /** Smallest turn that brings the picture level with the simulated crank. */
  private behind(): number {
    const d = this.engine.theta - this.theta;
    return (d - 720 * Math.round(d / 720)) * DEG;
  }

  private look(): View {
    const e = this.engine;
    const t = e.tune;
    return {
      crank: this.eye,
      theta: this.theta,
      clutch: this.clutch,
      lift: e.clutchLift,
      clutchLever: e.controls.clutch,
      wear: t.plateWear,
      slides: e.cyl.map((c) => c.slide * 1000),
      fly: e.cyl.map((c) => e.butterfly(c.index)),
      fuel: t.floatLevel,
      lash: (c, side, k) => e.hotLash(c, side, k),
      balancerSlip: (t.balancerTeeth / (e.spec.teeth.balancer ?? 1)) * TAU,
      allValves: e.allValves,
      ratio: e.ratio,
      pulley: this.pulley,
      output: this.output,
      wheel: this.wheel,
      drum: this.drum,
      foot: e.controls.foot,
      brake: e.controls.stop,
      shoes: e.spec.cvt ? Math.min(1, (e.omega / e.ratio / e.spec.cvt.bite) ** 2) : 0,
      starter: this.starter,
      fan: this.fan,
      thermostat: e.thermostatOpen,
      magnify: this.magnify,
    };
  }

  private shake(): void {
    const e = this.engine;
    const k = this.shakeScale;
    const bin = (this.theta / BIN_DEG) | 0;
    const moving = e.omega > 5 && this.slow < 1;
    const s = (axis: keyof Vib) => (moving ? e.vibTrace[axis][bin] : e.vib[axis]) * k;
    this.pivot.position.x = CENTRE[0] + soft(s('x'), 14);
    this.pivot.position.y = CENTRE[1] + soft(s('y'), 14);
    // Rocking is nil with the balancer in time and a fraction of a millimetre without, hence the extra gain.
    this.pivot.rotation.set(soft(s('rock') * 5, 0.07), soft(s('yaw') * 5, 0.07), soft(s('roll'), 0.07));
  }
}
