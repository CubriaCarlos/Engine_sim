import * as T from 'three';
import type { Cams } from '../sim/cam';
import type { EngineSpec, Side } from '../sim/spec';
import { cylY, merge, type Geo, type P3 } from './kit';
import type { Layout, Row } from './layout';
import { ghostOf, mat, type Mat } from './materials';

export const SYSTEMS = {
  intake: 'Intake and carburettors',
  exhaust: 'Exhaust',
  cooling: 'Cooling',
  top: 'Top end',
  right: 'Right side and clutch',
  left: 'Left side and starter',
  bottom: 'Bottom end',
  gearbox: 'Gearbox',
  drive: 'Back wheel and pedals',
} as const;
export type System = keyof typeof SYSTEMS;

export interface PartSpec {
  id: string;
  name: string;
  system: System;
  note: string;
  data?: [string, string][];
  /** Parts that have to come off before this one can. On a V, a name means the one in the same row, or else all of them. */
  first?: string[];
  /** Part it sits inside and comes away with. */
  inside?: string;
  /** Where its drawing sits in its mount's frame, if not on the origin. */
  at?: P3;
  /** Direction and distance it leaves in, mm, in its mount's frame. */
  pull: P3;
  /** The crank cannot turn, or make compression, without it. */
  vital?: boolean;
  /** What taking hold of it in the picture does. */
  works?: 'shift' | 'brake';
}
/** Whatever differs from the shared drawing's. */
export type PartText = Partial<Pick<PartSpec, 'name' | 'note' | 'data' | 'first' | 'pull'>>;

/** Everything the moving parts need to draw one frame. */
export interface View {
  /** Continuous visual crank angle, rad. */
  crank: number;
  /** Same angle within the 720° cycle, degrees. */
  theta: number;
  clutch: number;
  /** Pressure plate lift, mm (true). */
  lift: number;
  clutchLever: number;
  wear: number;
  /** Per cylinder: slide lift in mm, butterfly angle in rad. */
  slides: number[];
  fly: number[];
  fuel: number;
  lash: (c: number, side: Side, k: number) => number;
  balancerSlip: number;
  /** Both valves of each pair at work. Always so without VTEC. */
  allValves: boolean;
  /** Belt drives: crank turns per turn of the rear pulley, and that pulley's angle. */
  ratio: number;
  pulley: number;
  /** Angles of the gearbox output shaft and the back wheel, forwards. */
  output: number;
  wheel: number;
  /** Selector drum, in gears: 0 is first, and neutral is halfway to second. */
  drum: number;
  /** The foot on the gear pedal, −1 down to 1 up, and on the brake, 0 to 1. */
  foot: number;
  brake: number;
  /** How far the shoes of a centrifugal clutch have swung out: 1 = touching. */
  shoes: number;
  starter: number;
  fan: number;
  thermostat: number;
  /** Multiplier on clearances and plate gaps so they can be seen. */
  magnify: number;
}
export type Animate = (v: View) => void;

export type Look = 'solid' | 'ghost' | 'off';

const boltGeo = merge(
  new T.CylinderGeometry(0.86, 0.86, 0.62, 6).translate(0, 0.51, 0),
  new T.CylinderGeometry(1.12, 1.18, 0.2, 20).translate(0, 0.1, 0),
  cylY(0.5, -3.4, 0, 0, 0, 10),
);

const ghostCache = new Map<T.Material, T.ShaderMaterial>();
const hoverCache = new Map<T.Material, T.Material>();

export class Part {
  readonly group = new T.Group();
  /** Holds everything drawn; the group around it is what moves when the part comes off. */
  private readonly body = new T.Group();
  readonly meshes: T.Mesh[] = [];
  private bolts: { m: T.Mesh; home: T.Vector3; dir: T.Vector3; delay: number }[] = [];
  look: Look = 'solid';
  hover = false;
  /** 0 = bolted on, 1 = on the bench. */
  t = 0;
  private painted = '';

  /** `base` is the id without its row. */
  constructor(readonly spec: PartSpec, readonly base: string, readonly bank: Bank | null, mount: T.Object3D) {
    this.group.userData.part = this;
    this.body.position.set(...(spec.at ?? [0, 0, 0]));
    this.group.add(this.body);
    mount.add(this.group);
  }

  mesh(geo: Geo, m: Mat, parent: T.Object3D = this.body): T.Mesh {
    const x = new T.Mesh(geo, mat[m]);
    x.castShadow = x.receiveShadow = true;
    x.userData.base = mat[m];
    parent.add(x);
    this.meshes.push(x);
    return x;
  }

  sub(parent: T.Object3D = this.body): T.Group {
    const g = new T.Group();
    parent.add(g);
    return g;
  }

  /** Flange bolt seated at p with its head pointing along dir. `d` is the thread size in mm. */
  bolt(p: P3, dir: P3, d = 6, length = 1): void {
    const m = this.mesh(boltGeo, 'bolt');
    m.scale.set(d, d * length, d);
    m.userData.small = true;
    m.castShadow = false;
    const n = new T.Vector3(...dir).normalize();
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n);
    m.position.set(...p);
    this.bolts.push({ m, home: m.position.clone(), dir: n, delay: (this.bolts.length % 9) / 9 });
  }

  /** Returns true while still moving. */
  step(dt: number): boolean {
    const goal = this.look === 'off' ? 1 : 0;
    if (this.t === goal) return false;
    const rate = dt / (this.bolts.length ? 1.15 : 0.7);
    this.t = goal > this.t ? Math.min(goal, this.t + rate) : Math.max(goal, this.t - rate);
    this.pose();
    return true;
  }

  private pose(): void {
    const undo = this.bolts.length ? 0.42 : 0;
    for (const b of this.bolts) {
      const k = T.MathUtils.clamp((this.t - b.delay * 0.16) / 0.26, 0, 1);
      b.m.position.copy(b.home).addScaledVector(b.dir, k * 34);
      b.m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.dir);
      b.m.rotateY(k * 14);
    }
    const move = T.MathUtils.clamp((this.t - undo) / (1 - undo), 0, 1);
    const e = move * move * (3 - 2 * move);
    this.group.position.set(...this.spec.pull).multiplyScalar(e);
    const fade = T.MathUtils.clamp((1 - this.t) / 0.12, 0, 1);
    this.group.scale.setScalar(Math.max(0.001, fade));
    this.group.visible = this.t < 1;
  }

  explode(k: number): void {
    if (this.t === 0) this.group.position.set(...this.spec.pull).multiplyScalar(k * 0.55);
  }

  paint(): void {
    const key = `${this.look === 'ghost'}|${this.hover}`;
    if (key === this.painted) return;
    this.painted = key;
    for (const m of this.meshes) {
      const base = m.userData.base as T.MeshStandardMaterial;
      m.castShadow = this.look !== 'ghost' && !m.userData.small;
      m.renderOrder = this.look === 'ghost' ? 5 : 0;
      m.material = this.look === 'ghost' ? ghost(base, this.hover) : this.hover ? hovered(base) : base;
    }
  }
}

function ghost(base: T.MeshStandardMaterial, hover: boolean): T.Material {
  let g = ghostCache.get(base);
  if (!g) ghostCache.set(base, (g = ghostOf(base.color)));
  if (!hover) return g;
  let h = hoverCache.get(g);
  if (!h) hoverCache.set(g, (h = ghostOf(new T.Color(0xe0442e))));
  return h;
}

function hovered(base: T.MeshStandardMaterial): T.Material {
  let h = hoverCache.get(base);
  if (!h) {
    const c = base.clone();
    c.emissive.set(0xc8321f);
    c.emissiveIntensity = 0.28;
    hoverCache.set(base, (h = c));
  }
  return h;
}

/** The frames one row of cylinders is drawn in. Its parts carry the row's name when there is more than one. */
export class Bank {
  /** Leaned over with the cylinders. `upper` is too, and mirrored if the row is. */
  readonly leaned = new T.Group();
  readonly upper = new T.Group();
  readonly head = new T.Group();

  constructor(readonly a: Assembly, readonly L: Row) {
    a.case.add(this.leaned);
    this.leaned.add(this.upper);
    this.upper.add(this.head);
    this.leaned.rotation.z = -L.TILT;
    this.upper.scale.x = L.DIR;
    this.head.position.y = L.HEAD_Y;
  }

  part(shared: PartSpec, mount: 'leaned' | 'upper' | 'head' = 'head'): Part {
    return this.a.part(shared, this, this[mount]);
  }
}

export class Assembly {
  /** Children are in millimetres. */
  readonly root = new T.Group();
  /** The engine, which shakes on its mounts. */
  readonly case = new T.Group();
  /** What hangs from the bike's frame instead, and stays put. */
  readonly chassis = new T.Group();
  readonly banks: Bank[];
  readonly parts = new Map<string, Part>();
  readonly animate: Animate[] = [];
  onchange: () => void = () => {};
  /** Insulator noses, tinted by how each cylinder has been running. */
  plugTips: T.MeshStandardMaterial[] = [];
  /** How far the input shaft has to turn for a gear's dogs to face their slots, given both shaft angles. */
  dogs: (gear: number, input: number, output: number) => number = () => 0;
  private queue: { id: string; look: Look }[] = [];

  constructor(readonly spec: EngineSpec, readonly cams: Cams, readonly L: Layout, private readonly text: Record<string, PartText> = {}) {
    this.root.add(this.case, this.chassis);
    this.banks = L.ROWS.map((row) => new Bank(this, row));
  }

  part(shared: PartSpec, bank: Bank | null = null, mount: T.Object3D = this.case): Part {
    const row = this.banks.length > 1 && bank ? bank.L.NAME : '';
    const spec = { ...shared, ...this.text[shared.id], ...this.text[`${shared.id}.${row}`] };
    if (row) Object.assign(spec, { id: `${shared.id}.${row}`, name: `${spec.name}, ${row}` });
    const p = new Part(spec, shared.id, bank, mount);
    this.parts.set(spec.id, p);
    return p;
  }

  get(id: string): Part {
    const p = this.parts.get(id);
    if (!p) throw new Error(`No part "${id}"`);
    return p;
  }

  /** The part with that id, or the one in every row of a V. */
  named(id: string): Part[] {
    return [...this.parts.values()].filter((p) => p.spec.id === id || p.base === id);
  }

  /** The bank a cylinder is in, and its place there. */
  seat(cyl: number): { bank: Bank; i: number } {
    const bank = this.banks.find((b) => b.L.CYL.includes(cyl))!;
    return { bank, i: bank.L.CYL.indexOf(cyl) };
  }

  fitted(id: string): boolean {
    return this.named(id).every((p) => p.look !== 'off');
  }

  /** Everything still in the way of a part, outermost first. */
  blockers(id: string): string[] {
    const out: string[] = [];
    const walk = (x: string) => {
      for (const b of this.get(x).spec.first ?? []) {
        walk(b);
        if (this.fitted(b) && !out.includes(b)) out.push(b);
      }
    };
    walk(id);
    return out;
  }

  /** Takes a part off, or puts it back, clearing whatever is in the way first. Returns what had to move. */
  setLook(id: string, look: Look): string[] {
    const p = this.get(id);
    const moving = look === 'off' ? p.look !== 'off' : p.look === 'off';
    const cleared = moving ? this.blockers(id) : [];
    for (const b of cleared) this.queue.push({ id: b, look: 'off' });
    this.queue.push({ id, look });
    if (moving) for (const x of this.parts.values()) if (cleared.concat(id).includes(x.spec.inside!)) this.queue.push({ id: x.spec.id, look: x.spec.inside === id ? look : 'off' });
    this.pump();
    return cleared;
  }

  /** Sets many looks at once with no ceremony, for the view presets. */
  setAll(f: (p: Part) => Look): void {
    this.queue.length = 0;
    for (const p of this.parts.values()) p.look = f(p);
    this.onchange();
  }

  private pump(): void {
    while (this.queue.length) {
      const next = this.queue[0];
      const p = this.get(next.id);
      const busy = [...this.parts.values()].some((x) => x !== p && x.look === 'off' && x.t < 0.62 && (p.spec.first ?? []).includes(x.spec.id));
      if (busy) return;
      p.look = next.look;
      this.queue.shift();
      this.onchange();
    }
  }

  step(dt: number, explode: number): void {
    const hurry = 1 + this.queue.length * 0.12;
    for (const p of this.parts.values()) {
      if (!p.step(dt * hurry)) p.explode(explode);
      p.paint();
    }
    this.pump();
  }
}
