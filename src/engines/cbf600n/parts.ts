import * as T from 'three';
import { buildExhaust } from '../../scene/around';
import type { Assembly } from '../../scene/assembly';
import { cylZ, ext, extY, lathe, merge, pipe, poly, rect, ring, strip, v3, type P2 } from '../../scene/kit';
import { AIRBOX, CATS } from './layout';

/** The Hornet's: a box behind the carburettors, not over them, with no ram-air ducts. */
export function buildHornetAirbox(a: Assembly): void {
  const { L } = a;
  const { half, toe } = AIRBOX;
  const airbox = a.part({
    id: 'airbox', name: 'Airbox', system: 'intake',
    note: 'The Hornet’s own, by its part number. It sits behind the carburettors and breathes through one duct, where the CBR600F3 has a bigger box with two ducts to the front. Two double rubber tubes join it to the carburettors.',
    data: [['Honda part', '17221-MBZ-G00'], ['Position', 'Estimated']], first: ['filter'], pull: [-240, 120, 0],
  });
  const rim = 350;
  // Anticlockwise from the back of the lid, down round the bottom and up the wall the tubes plug into.
  const wall: P2[] = [[-304, rim], [-312, 300], [-296, 254], [-244, 236], [-158, 242], [-122, 268], [-112, rim]];
  airbox.mesh(merge(
    ext(strip(wall, 4), -half, half),
    ext(poly(wall, 8), -half - 4, -half), ext(poly(wall, 8), half, half + 4),
    // The duct, out of the back wall.
    pipe([[-300, 318, 0], [-330, 336, 0], [-384, 350, 0]], 25, 30, 24),
    // Sub air cleaner: clean air for the vents of the carburettors.
    cylZ(19, -half - 30, -half - 3, -216, 296),
  ), 'plastic');
  const [m, n] = [L.tract(L.MOUTH - 4), L.tract(L.MOUTH + 22)];
  airbox.mesh(merge(
    ...L.CYL_Z.map((z) => pipe([[...m, z], [...n, z * 0.96], [-124, 294, z * toe]], 24, 24, 24)),
    ...L.CYL_Z.map((z) => ring(29, 23, -6, 6, 1).rotateY(Math.PI / 2).rotateZ(L.CARB_AXIS - L.TILT).translate(...m, z)),
    // Each pair is one moulding: the web between its two tubes.
    ...[-1, 1].map((s) => ext(poly([[-118, 284], [-96, 268], [-88, 280], [-112, 300]], 3), s * 62 - 14, s * 62 + 14)),
    pipe([[-206, 296, -half - 24], [-150, 280, -half - 22], [-100, 262, -half - 8], [-58, 236, -72]], 4, 40, 10),
  ), 'rubber');

  const filter = a.part({
    id: 'filter', name: 'Air filter and cover', system: 'intake',
    note: 'A paper panel under a cover on top of the box, reached by lifting the tank (estimated). A clogged one strangles the engine and enriches the mixture.', pull: [0, 170, 0],
  });
  const [x0, x1] = [-296, -120];
  const folds: P2[] = Array.from({ length: 41 }, (_, i) => [-half + 12 + (i * (2 * half - 24)) / 40, i % 2 ? 342 : 324]);
  const pleat = poly([...folds, ...folds.map(([z, y]) => [z, y + 1.4] as P2).reverse()]);
  filter.mesh(ext(pleat, x0 + 8, x1 - 8, 0, 2, false).rotateY(Math.PI / 2), 'filter');
  const lid = (g: number) => rect(x0 - 12 - g, x1 + 12 + g, -half - 6 - g, half + 6 + g, 18);
  filter.mesh(merge(extY(lid(0), rim, rim + 8, 1), extY(lid(-20), rim + 8, rim + 18, 5)), 'plastic');
  for (const x of [x0 - 3, x1 + 3]) for (const z of [-96, 0, 96]) filter.bolt([x, rim + 8, z], [0, 1, 0], 5);
}

/** The shared drawing, with a catalyst where the two pipes of each pair become one. */
export function buildCatalysts(a: Assembly): void {
  buildExhaust(a);
  const headers = a.parts.get('headers')!;
  for (const [from, to] of CATS) {
    const [p, q] = [v3(from), v3(to)];
    const len = p.distanceTo(q);
    const g = headers.sub();
    g.position.copy(p);
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), q.clone().sub(p).normalize());
    headers.mesh(lathe([[15, -22], [24, 2], [24, len - 4], [19, len + 14]], 36), 'header', g);
    headers.mesh(pipe([to, a.L.COLLECTOR!], 19, 12, 22), 'header');
  }
}
