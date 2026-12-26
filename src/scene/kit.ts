import * as T from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** All geometry is in millimetres: X forward, Y up, Z to the rider's right. */
export type P2 = [number, number];
export type P3 = [number, number, number];
export type Geo = T.BufferGeometry;
export const v3 = (p: P3): T.Vector3 => new T.Vector3(...p);

export function merge(...gs: Geo[]): Geo {
  const flat = gs.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    n.clearGroups();
    return n;
  });
  return mergeGeometries(flat, false)!;
}

/** Closed polygon with rounded corners; radius per point or one for all. */
export function poly(pts: P2[], r: number | number[] = 0): T.Shape {
  const s = new T.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[(i + n - 1) % n];
    const [bx, by] = pts[i];
    const [cx, cy] = pts[(i + 1) % n];
    const la = Math.hypot(ax - bx, ay - by);
    const lc = Math.hypot(cx - bx, cy - by);
    const k = Math.min(Array.isArray(r) ? r[i] : r, la * 0.49, lc * 0.49);
    const p: P2 = [bx + ((ax - bx) / la) * k, by + ((ay - by) / la) * k];
    const q: P2 = [bx + ((cx - bx) / lc) * k, by + ((cy - by) / lc) * k];
    if (i === 0) s.moveTo(...p);
    else s.lineTo(...p);
    if (k > 0) s.quadraticCurveTo(bx, by, ...q);
  }
  s.closePath();
  return s;
}

export const rect = (x0: number, x1: number, y0: number, y1: number, r = 0): T.Shape =>
  poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r);

export function hole(s: T.Shape, x: number, y: number, r: number): T.Shape {
  const h = new T.Path();
  h.absarc(x, y, r, 0, Math.PI * 2, true);
  s.holes.push(h);
  return s;
}

export function cut(s: T.Shape, inner: T.Shape): T.Shape {
  s.holes.push(new T.Path(inner.getPoints(16)));
  return s;
}

export const disc = (x: number, y: number, r: number): T.Shape => {
  const s = new T.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2, false);
  return s;
};

export interface Circle { x: number; y: number; r: number }

/**
 * Taut belt around circles given in anticlockwise order: outer tangents joined by arcs.
 * Gives chain runs, and organic cast outlines when the circles are bosses.
 */
export function belt(cs: Circle[], step = 0.12): P2[] {
  const n = cs.length;
  const out: P2[] = [];
  const angles = cs.map((a, i) => {
    const b = cs[(i + 1) % n];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return Math.atan2(b.y - a.y, b.x - a.x) - Math.acos(Math.max(-1, Math.min(1, (a.r - b.r) / d)));
  });
  for (let i = 0; i < n; i++) {
    const c = cs[i];
    const from = angles[(i + n - 1) % n];
    let to = angles[i];
    while (to < from - 1e-9) to += Math.PI * 2;
    if (to - from > Math.PI * 2 - 1e-6) to -= Math.PI * 2;
    const k = Math.max(1, Math.ceil((to - from) / step));
    for (let j = 0; j <= k; j++) {
      const t = from + ((to - from) * j) / k;
      out.push([c.x + c.r * Math.cos(t), c.y + c.r * Math.sin(t)]);
    }
  }
  return out;
}

export const outline = (cs: Circle[], grow = 0, step = 0.09): T.Shape =>
  poly(belt(cs.map((c) => ({ ...c, r: c.r + grow })), step));

/** Extrudes along Z between two planes; the bevel stays inside them. Gentle curves are shaded smooth. */
export function ext(s: T.Shape | T.Shape[], z0: number, z1: number, bevel = 0, curve = 20, smooth = true): Geo {
  const g = new T.ExtrudeGeometry(s, {
    depth: Math.max(0.01, z1 - z0 - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: bevel > 3 ? 4 : 2,
    curveSegments: curve,
  });
  g.translate(0, 0, z0 + bevel);
  return smooth ? roundOff(g) : g;
}

/** Smooth normals round the edge, but the flat caps stay dead flat or their long triangles show. */
function roundOff(g: Geo): Geo {
  const out = toCreasedNormals(g, 0.8);
  const p = out.attributes.position;
  const n = out.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    const z = p.getZ(i);
    if (Math.abs(p.getZ(i + 1) - z) + Math.abs(p.getZ(i + 2) - z) > 1e-6) continue;
    const s = Math.sign((p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getY(i + 1) - p.getY(i)) * (p.getX(i + 2) - p.getX(i)));
    for (let k = 0; k < 3; k++) n.setXYZ(i + k, 0, 0, s);
  }
  return out;
}

/** Extrudes a plan-view shape (x, z) upwards along Y. */
export const extY = (s: T.Shape | T.Shape[], y0: number, y1: number, bevel = 0, curve = 24): Geo =>
  ext(s, y0, y1, bevel, curve).rotateX(-Math.PI / 2);

/** Open wall following a polyline, `t` thick to the inside (points run anticlockwise). */
export function strip(pts: P2[], t: number): T.Shape {
  const inner: P2[] = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const n1 = normal(a, p);
    const n2 = normal(p, b);
    const nx = (i === 0 ? n2[0] : i === pts.length - 1 ? n1[0] : n1[0] + n2[0]);
    const ny = (i === 0 ? n2[1] : i === pts.length - 1 ? n1[1] : n1[1] + n2[1]);
    const l = Math.hypot(nx, ny) || 1;
    const dot = i === 0 || i === pts.length - 1 ? 1 : (nx * n1[0] + ny * n1[1]) / l;
    return [p[0] + (nx / l) * (t / Math.max(0.5, dot)), p[1] + (ny / l) * (t / Math.max(0.5, dot))];
  });
  return poly([...pts, ...inner.reverse()]);
}
const normal = (a: P2, b: P2): P2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
};

export const ring = (ro: number, ri: number, z0: number, z1: number, bevel = 0, x = 0, y = 0): Geo =>
  ext(hole(disc(x, y, ro), x, y, ri), z0, z1, bevel, 40);

/** Profile points in the order that makes the faces look outwards, whichever way they were listed. */
function outward(pts: P2[]): P2[] {
  const volume = pts.reduce((sum, [r, h], i) => (i ? sum + (h - pts[i - 1][1]) * (r * r + r * pts[i - 1][0] + pts[i - 1][0] ** 2) : 0), 0);
  return volume < 0 ? pts.slice().reverse() : pts;
}

/** Solid of revolution about Z from (radius, z) points. */
export function lathe(pts: P2[], seg = 56, start = 0, sweep = Math.PI * 2): Geo {
  return new T.LatheGeometry(outward(pts).map(([r, z]) => new T.Vector2(Math.max(r, 0.001), z)), seg, start, sweep).rotateX(Math.PI / 2);
}
/** Solid of revolution about Y. */
export const latheY = (pts: P2[], seg = 48): Geo =>
  new T.LatheGeometry(outward(pts).map(([r, y]) => new T.Vector2(Math.max(r, 0.001), y)), seg);

export const cylZ = (r: number, z0: number, z1: number, x = 0, y = 0, seg = 32): Geo =>
  new T.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
export const cylY = (r: number, y0: number, y1: number, x = 0, z = 0, seg = 28): Geo =>
  new T.CylinderGeometry(r, r, y1 - y0, seg).translate(x, (y0 + y1) / 2, z);
export const cylX = (r: number, x0: number, x1: number, y = 0, z = 0, seg = 28): Geo =>
  new T.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Geo =>
  new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

export const curve = (pts: P3[], tension = 0.5): T.CatmullRomCurve3 =>
  new T.CatmullRomCurve3(pts.map(v3), false, 'catmullrom', tension);

export const pipe = (pts: P3[] | T.Curve<T.Vector3>, r: number, seg = 60, rad = 18): Geo =>
  new T.TubeGeometry(Array.isArray(pts) ? curve(pts) : pts, seg, r, rad, false);

/** Coil spring along Y, from 0 to `h`, with squashed ends. */
export function spring(r: number, wire: number, h: number, coils: number, seg = 14): Geo {
  class Helix extends T.Curve<T.Vector3> {
    getPoint(t: number, out = new T.Vector3()): T.Vector3 {
      const a = t * coils * Math.PI * 2;
      const e = 1 / coils;
      const y = t < e ? 0.25 * t : t > 1 - e ? 1 - 0.25 * (1 - t) : 0.25 * e + ((t - e) / (1 - 2 * e)) * (1 - 0.5 * e);
      return out.set(r * Math.cos(a), wire + y * (h - 2 * wire), r * Math.sin(a));
    }
  }
  return new T.TubeGeometry(new Helix(), Math.round(coils * seg), wire, 7, false);
}

export const pitchR = (teeth: number, module: number): number => (teeth * module) / 2;
export const chainR = (teeth: number, pitch: number): number => pitch / (2 * Math.sin(Math.PI / teeth));

/** Spur gear outline, tooth centred on angle 0. */
export function gearShape(teeth: number, module: number, bore = 0): T.Shape {
  const r = pitchR(teeth, module);
  const ro = r + module * 0.95;
  const ri = r - module * 1.2;
  const s = new T.Shape();
  const p = (Math.PI * 2) / teeth;
  const at = (rad: number, a: number): P2 => [rad * Math.cos(a), rad * Math.sin(a)];
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    const pts = [at(ri, a - p * 0.34), at(r, a - p * 0.245), at(ro, a - p * 0.12), at(ro, a + p * 0.12), at(r, a + p * 0.245), at(ri, a + p * 0.34)];
    pts.forEach((q, j) => (i === 0 && j === 0 ? s.moveTo(...q) : s.lineTo(...q)));
  }
  s.closePath();
  if (bore) hole(s, 0, 0, bore);
  return s;
}

export function gear(teeth: number, module: number, z0: number, z1: number, bore: number, windows = 0): Geo {
  const s = gearShape(teeth, module, bore);
  const r = pitchR(teeth, module);
  for (let i = 0; i < windows; i++) {
    const a = ((i + 0.5) / windows) * Math.PI * 2;
    hole(s, Math.cos(a) * (bore + r) * 0.52, Math.sin(a) * (bore + r) * 0.52, (r - bore) * 0.24);
  }
  return ext(s, z0, z1, 0, 10, false);
}

export function sprocketShape(teeth: number, pitch: number, bore: number): T.Shape {
  const r = chainR(teeth, pitch);
  const s = new T.Shape();
  const p = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    const q = (rad: number, b: number): P2 => [rad * Math.cos(b), rad * Math.sin(b)];
    const pts = [q(r - pitch * 0.3, a), q(r - pitch * 0.05, a + p * 0.27), q(r + pitch * 0.32, a + p * 0.43), q(r + pitch * 0.32, a + p * 0.57), q(r - pitch * 0.05, a + p * 0.73)];
    pts.forEach((x, j) => (i === 0 && j === 0 ? s.moveTo(...x) : s.lineTo(...x)));
  }
  s.closePath();
  return hole(s, 0, 0, bore);
}

/**
 * Rotation for gear B so its teeth sit in gear A's gaps. `dir` is the angle from A's centre to B's,
 * `rotA` the angle of one of A's teeth.
 */
export function meshPhase(teethA: number, rotA: number, teethB: number, dir: number): number {
  const pa = (Math.PI * 2) / teethA;
  const pb = (Math.PI * 2) / teethB;
  const d = (((dir - rotA) / pa) % 1 + 1) % 1;
  return dir + Math.PI - (0.5 - d) * pb;
}
