import * as T from 'three';
import type { Part } from './assembly';
import { belt, ext, merge, outline, type Circle, type Geo } from './kit';
import type { Mat } from './materials';

/** Anything that runs round pulleys or sprockets, drawn as instanced links that travel with the drive. */
export class Loop {
  private path: { x: number; y: number; s: number }[] = [];
  private length = 0;
  private readonly inst: T.InstancedMesh[];
  private readonly n: number;
  private readonly tmp = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly one = new T.Vector3(1, 1, 1);
  private readonly z = new T.Vector3(0, 0, 1);

  /** `links` draws the two kinds of link that alternate, X along the run and Y towards the inside, for a given spacing. */
  constructor(part: Part, circles: Circle[], pitch: number, links: (p: number) => [Geo, Geo], look: Mat, private at: number, parent?: T.Object3D) {
    this.reshape(circles, at);
    this.n = Math.round(this.length / pitch / 2) * 2;
    this.inst = links(this.length / this.n).map((g) => {
      const m = part.mesh(g, look, parent);
      const im = new T.InstancedMesh(g, m.material, this.n / 2);
      im.userData = { ...m.userData, small: true };
      im.castShadow = false;
      im.frustumCulled = false;
      const host = m.parent!;
      host.remove(m);
      part.meshes[part.meshes.indexOf(m)] = im;
      host.add(im);
      return im;
    });
    this.move(0);
  }

  /** Lays the same number of links along another path. */
  reshape(circles: Circle[], at: number): void {
    const pts = belt(circles, 0.05);
    let s = 0;
    pts.push(pts[0]);
    this.path = pts.map(([x, y], i) => {
      if (i) s += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
      return { x, y, s };
    });
    this.length = s;
    this.at = at;
  }

  private sample(s: number): { x: number; y: number } {
    let d = s % this.length;
    if (d < 0) d += this.length;
    let lo = 0;
    let hi = this.path.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.path[m].s <= d) lo = m;
      else hi = m;
    }
    const a = this.path[lo];
    const b = this.path[hi];
    const f = (d - a.s) / Math.max(1e-6, b.s - a.s);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  /** Distance between links as they lie, which a whole number of them makes slightly off the nominal one. */
  get pitch(): number {
    return this.length / this.n;
  }

  /** Angle of one of the joints on a circle the loop runs round, before anything has moved. */
  seat({ x, y, r }: Circle): number {
    const on = this.path.find((p) => Math.abs(Math.hypot(p.x - x, p.y - y) - r) < 1e-3)!;
    return Math.atan2(on.y - y, on.x - x) - (on.s % this.pitch) / r;
  }

  /** `travel` in mm, positive anticlockwise. */
  move(travel: number): void {
    const p = this.length / this.n;
    const t = travel % (2 * p);
    const pos = new T.Vector3();
    for (let i = 0; i < this.n; i++) {
      const a = this.sample(i * p + t);
      const b = this.sample((i + 1) * p + t);
      this.q.setFromAxisAngle(this.z, Math.atan2(b.y - a.y, b.x - a.x));
      pos.set((a.x + b.x) / 2, (a.y + b.y) / 2, this.at);
      this.tmp.compose(pos, this.q, this.one);
      this.inst[i % 2].setMatrixAt(i >> 1, this.tmp);
    }
    for (const m of this.inst) m.instanceMatrix.needsUpdate = true;
  }
}

/** A roller chain. */
export class Chain extends Loop {
  constructor(part: Part, circles: Circle[], pitch: number, width: number, at: number, parent?: T.Object3D) {
    super(part, circles, pitch, (p) => {
      const link = (z0: number, z1: number, r: number) => ext(outline([{ x: -p / 2, y: 0, r }, { x: p / 2, y: 0, r }], 0, 0.75), z0, z1, 0, 6, false);
      const w = width / 2;
      const roller = new T.CylinderGeometry(p * 0.27, p * 0.27, width * 0.96, 7).rotateX(Math.PI / 2);
      return [
        merge(link(-w * 0.62, -w * 0.4, p * 0.42), link(w * 0.4, w * 0.62, p * 0.42), roller.clone().translate(-p / 2, 0, 0), roller.clone().translate(p / 2, 0, 0)),
        merge(link(-w, -w * 0.72, p * 0.4), link(w * 0.72, w, p * 0.4)),
      ];
    }, 'chainPlate', at, parent);
  }
}
