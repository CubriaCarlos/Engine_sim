import * as T from 'three';
import { BINS, type Engine } from '../sim/engine';
import { DEG } from '../sim/spec';
import type { Assembly, View } from './assembly';
import { curve, type P3 } from './kit';
import type { Row } from './layout';

const material = () =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 600 } },
    vertexShader: `
      attribute vec4 tint; attribute float size; uniform float scale; varying vec4 vTint;
      void main() {
        vTint = tint;
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.35, d) * vTint.a;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint.rgb, a);
        #include <colorspace_fragment>
      }`,
  });

const rgb = (h: number): P3 => new T.Color(h).toArray() as P3;
const AIR = rgb(0x5fb4e8);
const PETROL = rgb(0xf2a413);
const FLAME = rgb(0xfff0b0);
const HOT = rgb(0xff6a1c);
const SPENT = rgb(0x8d8178);
const COLD_WATER = rgb(0x3f9be0);
const HOT_WATER = rgb(0xe4452d);
const OIL = rgb(0xd99a2b);
const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

class Cloud {
  readonly points: T.Points;
  private pos: Float32Array;
  private tint: Float32Array;
  private size: Float32Array;
  private g = new T.BufferGeometry();
  constructor(readonly n: number, parent: T.Object3D) {
    this.pos = new Float32Array(n * 3);
    this.tint = new Float32Array(n * 4);
    this.size = new Float32Array(n);
    this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.g.setAttribute('tint', new T.BufferAttribute(this.tint, 4));
    this.g.setAttribute('size', new T.BufferAttribute(this.size, 1));
    this.points = new T.Points(this.g, material());
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    parent.add(this.points);
  }
  set(i: number, x: number, y: number, z: number, c: P3, alpha: number, size: number): void {
    this.pos.set([x, y, z], i * 3);
    this.tint.set([c[0], c[1], c[2], alpha], i * 4);
    this.size[i] = size * 0.01;
  }
  flush(scale: number): void {
    for (const k of ['position', 'tint', 'size']) this.g.attributes[k].needsUpdate = true;
    (this.points.material as T.ShaderMaterial).uniforms.scale.value = scale;
  }
}

/** Evenly spaced samples along a route, with a wander so the stream fills its pipe. */
class Route {
  readonly length: number;
  private pts: T.Vector3[];
  constructor(pts: P3[]) {
    const c = curve(pts);
    this.length = c.getLength();
    this.pts = c.getSpacedPoints(160);
  }
  at(s: number, out: T.Vector3): T.Vector3 {
    const x = T.MathUtils.clamp(s, 0, 0.9999) * 160;
    const i = x | 0;
    return out.lerpVectors(this.pts[i], this.pts[i + 1], x - i);
  }
}

class Stream {
  private s: Float32Array;
  private j: Float32Array;
  private kind: Float32Array;
  private readonly cloud: Cloud;
  set show(on: boolean) { this.cloud.points.visible = on; }
  constructor(private route: Route, n: number, private radius: number | ((s: number) => number), parent: T.Object3D) {
    this.cloud = new Cloud(n, parent);
    this.s = Float32Array.from({ length: n }, (_, i) => (i + Math.random()) / n);
    this.j = Float32Array.from({ length: n * 3 }, () => Math.random() * 2 - 1);
    this.kind = Float32Array.from({ length: n }, () => Math.random());
  }
  /** Moves everything `mm` along the route, then colours each point by position and lot. */
  update(mm: number, paint: (s: number, kind: number) => [P3, number, number], scale: number): void {
    const d = T.MathUtils.clamp(mm, -140, 140) / this.route.length;
    const p = new T.Vector3();
    for (let i = 0; i < this.s.length; i++) {
      let s = this.s[i] + d;
      s -= Math.floor(s);
      this.s[i] = s;
      this.route.at(s, p);
      const r = typeof this.radius === 'number' ? this.radius : this.radius(s);
      const [c, a, z] = paint(s, this.kind[i]);
      const edge = Math.min(1, s * 14, (1 - s) * 14);
      this.cloud.set(i, p.x + this.j[i * 3] * r, p.y + this.j[i * 3 + 1] * r, p.z + this.j[i * 3 + 2] * r, c, a * edge, z);
    }
    this.cloud.flush(scale);
  }
}

export class Flows {
  private intake: Stream[];
  private exhaust: Stream[];
  private chamber: { cloud: Cloud; seeds: Float32Array; gas: T.Mesh; light: T.PointLight }[];
  private coolant: { small: Stream; big: Stream };
  private oil: Stream;
  private smoke: Stream;
  /** The row each cylinder is in. */
  private readonly rows: Row[];
  private readonly cylZ: number[];
  private readonly fireAt: readonly number[];

  constructor(a: Assembly) {
    const f = a.case;
    const { L } = a;
    const { ROUTES } = L;
    this.fireAt = a.spec.fireAt;
    const seats = this.fireAt.map((_, c) => a.seat(c));
    this.rows = seats.map(({ bank }) => bank.L);
    this.cylZ = seats.map(({ bank, i }) => bank.L.CYL_Z[i]);
    this.intake = this.cylZ.map((z, c) => {
      const { up, tract, MOUTH } = this.rows[c];
      const inlet = up(-24, 198);
      const pts: P3[] = [...ROUTES.air(z, c), ...[150, 120, 60, 0].map((d): P3 => [...tract((d * MOUTH) / 127), z]), [...inlet, z]];
      return new Stream(new Route(pts), 170, (s) => (s < 0.38 ? 26 : 10), f);
    });
    this.exhaust = this.cylZ.map((z, c) => {
      const port = this.rows[c].up(24, 192);
      const { tail, can } = ROUTES.outlets[c % ROUTES.outlets.length];
      return new Stream(new Route([[...port, z] as P3, ...ROUTES.header[c], ...tail.slice(1), ...can.slice(1)]), 210, (s) => (s > 0.74 ? 30 : 9), f);
    });
    this.chamber = this.cylZ.map((z, c) => {
      const { upper } = seats[c].bank;
      const cloud = new Cloud(90, upper);
      const gas = new T.Mesh(new T.CylinderGeometry(L.BORE_R - 0.9, L.BORE_R - 0.9, 1, 40).translate(0, 0.5, 0), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.2 }));
      gas.position.z = z;
      gas.renderOrder = 3;
      const light = new T.PointLight(0xff9a3c, 0, 3.2, 1.6);
      light.position.set(0, L.DECK - 4, z);
      upper.add(gas, light);
      return { cloud, gas, light, seeds: Float32Array.from({ length: 90 * 3 }, () => Math.random()) };
    });
    const small: P3[] = [...ROUTES.jacket, ...ROUTES.hoseHead];
    const big: P3[] = [...ROUTES.hoseTop.slice().reverse(), ...ROUTES.radiator, ...ROUTES.hoseBottom, ...ROUTES.pumpInlet, ...ROUTES.hosePump];
    this.coolant = { small: new Stream(new Route(small), 260, 6, f), big: new Stream(new Route(big), 340, 6, f) };
    this.oil = new Stream(new Route(ROUTES.oil), 260, 3.4, f);
    this.smoke = new Stream(new Route(ROUTES.smoke), 120, (s) => 12 + 70 * s, f);
  }

  update(e: Engine, v: View, dtVis: number, dt: number, scale: number): void {
    const f = e.fitted;
    this.intake.forEach((s, c) => (s.show = f.boots[c] && f.carbs[c]));
    for (const s of this.exhaust) s.show = f.complete;
    for (const c of this.chamber) c.gas.visible = c.cloud.points.visible = c.light.visible = f.complete;
    this.coolant.small.show = f.complete && f.waterPump;
    this.coolant.big.show = f.waterPump && f.radiator;
    this.oil.show = f.complete;
    const bin = Math.min(BINS - 1, (v.theta / 720) * BINS) | 0;
    for (const cyl of e.cyl) {
      const c = cyl.index;
      const tr = cyl.trace;
      const phi = 14.7 / Math.max(5, cyl.afrMetered || 99);
      const wet = Math.min(0.92, 0.42 * phi * phi);
      const spin = e.omega > 5 ? 1 : 0;
      this.intake[c].update((tr.qIn[bin] / (1.2 * 9e-4)) * 1000 * dtVis * spin, (s, k) =>
        s < 0.38 && !f.airbox ? [AIR, 0, 0] : s > 0.66 && k < wet ? [PETROL, 0.95, 5.2] : [AIR, 0.5, 4], scale);
      const hot = T.MathUtils.clamp((cyl.headT - 500) / 700, 0, 1);
      const end = !f.headers ? 0.1 : !f.silencer ? 0.76 : 1;
      this.exhaust[c].update((tr.qEx[bin] / (0.36 * 8.6e-4)) * 1000 * dtVis * spin, (s) =>
        [mix(SPENT, HOT, hot * Math.max(0, 1 - s * 1.5)), s > end ? 0 : 0.62, 5], scale);
      this.fillChamber(c, tr, bin, (((v.theta - this.fireAt[c]) % 720) + 720) % 720, v);
    }
    const heat = (k: number): number => T.MathUtils.clamp((k - 293) / 75, 0, 1);
    const warm = mix(COLD_WATER, HOT_WATER, heat(e.tCool));
    const cool = mix(COLD_WATER, HOT_WATER, heat(e.tRad));
    this.coolant.small.update(e.coolFlow * 900 * dt, () => [warm, 0.75, 5], scale);
    this.coolant.big.update(e.coolFlow * e.thermostatOpen * 1500 * dt, (s) => [s < 0.12 ? warm : s < 0.42 ? mix(warm, cool, (s - 0.12) / 0.3) : cool, 0.75, 5], scale);
    this.oil.update(Math.min(9, e.omega * 0.02) * 60 * dt, () => [OIL, 0.7, 4], scale);
    const puff = Math.min(1, e.smoke * 1.4 + e.steam * 0.35);
    const shade = mix(rgb(0xdfe6e4), rgb(0x1c1a19), Math.min(1, e.smoke * 2.2));
    this.smoke.update(Math.min(8, 1 + e.omega * 0.01) * 60 * dt, (s, k) => [shade, puff * 0.34 * (1 - s) * (0.5 + 0.5 * k), 26 + 90 * s], scale);
  }

  private fillChamber(c: number, tr: Engine['cyl'][0]['trace'], bin: number, cyc: number, v: View): void {
    const { cloud, seeds, gas, light } = this.chamber[c];
    const L = this.rows[c];
    const a = v.crank - this.fireAt[c] * DEG;
    const reach = L.BORE_R - 2.5;
    const px = L.CRANK_R * Math.sin(a);
    const crown = L.CRANK_R * Math.cos(a) + Math.sqrt(L.ROD_L ** 2 - px * px) + L.CROWN_H;
    const h = L.DECK + 6 - crown;
    const burn = tr.burn[bin];
    const burning = burn > 0.001 && burn < 0.999 && cyc < 200;
    const temp = tr.T[bin];
    const phi = Math.min(2, tr.phi[bin]);
    const glow = T.MathUtils.clamp((temp - 900) / 1500, 0, 1);
    const fresh = mix(AIR, PETROL, T.MathUtils.clamp(phi * 0.42, 0, 0.9));
    const tone = burning || glow > 0.05 ? mix(SPENT, HOT, glow) : burn > 0.5 ? SPENT : fresh;
    gas.position.y = crown;
    gas.scale.y = Math.max(0.5, h);
    const m = gas.material as T.MeshBasicMaterial;
    m.color.setRGB(...tone);
    m.opacity = 0.1 + 0.32 * glow + 0.1 * Math.min(1, tr.p[bin] / 2e6);
    light.intensity = glow * glow * 5;
    for (let i = 0; i < cloud.n; i++) {
      const r = reach * Math.sqrt(seeds[i * 3]);
      const w = seeds[i * 3 + 1] * Math.PI * 2 + v.crank * 0.22;
      const x = r * Math.cos(w);
      const z = r * Math.sin(w);
      // The flame walks outwards from the plug.
      const lit = burning && r / reach < Math.cbrt(burn) * 1.05;
      const petrol = seeds[i * 3 + 2] < Math.min(0.92, 0.42 * phi * phi);
      const col = lit ? mix(HOT, FLAME, 1 - r / 40) : glow > 0.05 && !burning ? mix(SPENT, HOT, glow) : burn > 0.5 && !burning ? SPENT : petrol ? PETROL : AIR;
      cloud.set(i, x, crown + 1.5 + seeds[(i * 3 + 5) % seeds.length] * Math.max(1, h - 3), this.cylZ[c] + z, col, lit ? 1 : 0.75, lit ? 11 : 4.6);
    }
    cloud.flush(this.lastScale);
  }
  lastScale = 600;
}
