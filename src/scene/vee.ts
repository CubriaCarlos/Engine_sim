import * as T from 'three';
import type { Assembly } from './assembly';
import { FAN, fanData } from './around';
import { box, cylX, cylZ, ext, extY, merge, pipe, poly, rect, ring, strip, type Geo, type P2, type P3 } from './kit';
import type { Row } from './layout';

/** Where the airbox of a V sits, in a frame that stands square on the valley. */
function valley(rows: Pick<Row, 'TILT' | 'CYL' | 'CYL_Z' | 'tract' | 'MOUTH' | 'CARB_K'>[]) {
  const lean = rows.reduce((sum, r) => sum + r.TILT, 0) / rows.length;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const mouths = rows.flatMap((r) => r.CYL_Z.map((z, i) => {
    const [x, y] = r.tract(r.MOUTH);
    return { cyl: r.CYL[i], at: [x * c - y * s, x * s + y * c] as P2, z };
  }));
  const xs = mouths.map((m) => m.at[0]);
  const y0 = Math.max(...mouths.map((m) => m.at[1])) - 6;
  return {
    lean, mouths, y0, rim: y0 + 78, x0: Math.min(...xs) - 62, x1: Math.max(...xs) + 62,
    half: Math.max(...mouths.map((m) => Math.abs(m.z))) + 66,
    /** Back to the engine frame. */
    out: (x: number, y: number): P2 => [x * c + y * s, y * c - x * s],
  };
}

/** In through a snout, over the filter and down to one cylinder's inlet. */
export function valleyAir(rows: Parameters<typeof valley>[0], cyl: number): P3[] {
  const { mouths, out, rim, x1 } = valley(rows);
  const { at: [x, y], z } = mouths.find((m) => m.cyl === cyl)!;
  const s = Math.sign(z);
  return [[...out(x1 + 80, rim - 10), s * 74], [...out(x1 + 24, rim + 16), s * 56], [...out(x1 - 44, rim + 14), s * 44], [...out((x + x1) / 2 - 40, rim - 6), (s * 30 + z) / 2], [...out(x, y + 30), z]];
}

/** A box over the valley of a V that every carburettor or throttle body breathes from, with a panel filter in its lid. */
export function buildVeeAirbox(a: Assembly): void {
  const { mouths, lean, x0, x1, y0, rim, half } = valley(a.L.ROWS);
  const K = a.L.CARB_K;
  const airbox = a.part({
    id: 'airbox', name: 'Airbox', system: 'intake',
    note: 'A still volume of air over the valley for all the cylinders to breathe from. Without it the mixture goes lean and the intake gets loud.',
    first: ['filter'], pull: [-40, 260, 0],
  });
  const g = airbox.sub();
  g.rotation.z = -lean;
  const wall: P2[] = [[x0 - 16, rim], [x0 - 10, y0 + 24], [x0 + 8, y0], [x1 - 8, y0], [x1 + 10, y0 + 24], [x1 + 16, rim]];
  const sides = (z: number) => ext(poly(wall, 10), z, z + 4);
  airbox.mesh(merge(ext(strip(wall, 4), -half, half), sides(-half - 4), sides(half)), 'plastic', g);
  airbox.mesh(merge(...mouths.map(({ at: [x, y], z }) => ring(34 * K, 25 * K, y - 14, y + 5, 1).rotateX(-Math.PI / 2).translate(x, 0, z))), 'rubber', g);

  const filter = a.part({ id: 'filter', name: 'Air filter and lid', system: 'intake', note: 'A flat paper panel under the lid. A clogged one strangles the engine and enriches the mixture.', pull: [-20, 180, 0] });
  const f = filter.sub();
  f.rotation.z = -lean;
  const n = 44;
  const folds: P2[] = Array.from({ length: n + 1 }, (_, i) => [-half + 8 + (i * (2 * half - 16)) / n, i % 2 ? rim - 6 : rim - 24]);
  const pleat = poly([...folds, ...folds.map(([z, y]) => [z, y + 1.4] as P2).reverse()]);
  filter.mesh(ext(pleat, x0, x1, 0, 2, false).rotateY(Math.PI / 2), 'filter', f);
  const lid = (k: number) => rect(x0 - 22 - k, x1 + 22 + k, -half - 6 - k, half + 6 + k, 18);
  filter.mesh(merge(extY(lid(0), rim, rim + 8, 1), extY(lid(-16), rim + 8, rim + 26, 6)), 'plastic', f);
  for (const s of [-1, 1]) filter.mesh(pipe([[x1 - 40, rim + 14, s * 44], [x1 + 24, rim + 16, s * 56], [x1 + 70, rim - 4, s * 72]], 20, 30, 24), 'plastic', f);
  for (const x of [x0 - 12, x1 + 12]) for (const z of [-half + 14, 0, half - 14]) filter.bolt([x * Math.cos(lean) + (rim + 8) * Math.sin(lean), -x * Math.sin(lean) + (rim + 8) * Math.cos(lean), z], [Math.sin(lean), Math.cos(lean), 0], 5);
}

/** A radiator on each flank instead of one across the front, with a fan inside the left one. */
export function buildSideRadiators(a: Assembly): void {
  const { at: [x, y, z], w, h, links } = a.L.SIDE_RADIATORS!;
  const rad = a.part({
    id: 'radiator', name: 'Radiators', system: 'cooling',
    note: 'One on each flank, so the front of the bike can be narrow. On a bench with no wind they rely on the fan.',
    first: ['fan'], pull: [150, 60, 0],
  });
  const place = (s: number) => {
    const g = rad.sub();
    g.position.set(x, y, s * z);
    g.rotation.set(0, s * 0.16, 0.1);
    return g;
  };
  for (const s of [-1, 1]) {
    const g = place(s);
    const fins: Geo[] = [];
    const n = Math.round((2 * h - 24) / 8.3);
    for (let i = 0; i < n; i++) fins.push(box(-w, w, -h + 14 + i * 8.3, -h + 16.4 + i * 8.3, -10, 10));
    rad.mesh(merge(...fins, box(-w, w, -h + 8, h - 8, -3, 3)), 'radiator', g);
    rad.mesh(merge(
      box(-w - 4, w + 4, h - 8, h + 14, -14, 14), box(-w - 4, w + 4, -h - 14, -h + 8, -14, 14),
      box(-w - 4, -w, -h, h, -12, 12), box(w, w + 4, -h, h, -12, 12),
      cylX(11, -w - 26, -w, h + 3, 0), cylX(11, -w - 26, -w, -h - 3, 0),
    ), 'radiator', g);
    const mesh: Geo[] = [];
    for (let i = 0; i < 9; i++) mesh.push(box(-w, w, -h + 14 + (i * (2 * h - 30)) / 8, -h + 16 + (i * (2 * h - 30)) / 8, s * 14 - 1, s * 14 + 1));
    rad.mesh(merge(...mesh), 'plastic', g);
  }
  rad.mesh(merge(...links.map((l) => pipe(l, 11, 60, 16))), 'hose');

  const fan = a.part({ ...FAN, data: fanData(a), pull: [30, 190, 0] });
  const fg = fan.sub();
  fg.position.set(x, y, -z + 27);
  fg.rotation.set(0, -0.16, 0.1);
  const r = w - 2;
  fan.mesh(merge(ring(r, r - 3, -7, 7, 1), cylZ(16, 0, 14), ...[0, 1, 2].map((i) => box(0, r - 2, -3, 3, 6, 9).rotateZ((i * Math.PI * 2) / 3))), 'plastic', fg);
  const blades = fan.sub(fg);
  const reach = r - 24;
  fan.mesh(merge(cylZ(17, -8, 3), ...Array.from({ length: 5 }, (_, i) => new T.BoxGeometry(reach, 26, 2).rotateX(0.55).translate(17 + reach / 2, 0, -3).rotateZ((i * Math.PI * 2) / 5))), 'hose', blades);
  a.animate.push((v) => (blades.rotation.z = v.fan));
}
