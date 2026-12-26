import type { Assembly } from '../../scene/assembly';
import { box, cylX, ext, extY, lathe, merge, pipe, poly, rect, ring, strip, type P2 } from '../../scene/kit';
import * as T from 'three';

/** A wide box over the carburettors with a flat panel filter in its lid. */
export function buildAirbox(a: Assembly): void {
  const { L } = a;
  const [mx, my] = L.tract(L.MOUTH);
  const airbox = a.part({
    id: 'airbox', name: 'Airbox', system: 'intake',
    note: 'A still volume of air above the engine for all four carburettors to breathe from. Without it the mixture goes lean and the intake gets loud.',
    first: ['filter'], pull: [-120, 230, 0],
  });
  const rim = 344;
  // Anticlockwise from the back of the lid, down round the bottom and up the wall the carburettors plug into.
  const wall: P2[] = [[-216, rim], [-232, 306], [-224, 252], [-180, 224], [-100, 222], [mx + 26, my + 36], [mx + 12, rim]];
  const half = 140;
  airbox.mesh(merge(
    ext(strip(wall, 4), -half, half),
    ext(poly(wall, 8), -half - 4, -half), ext(poly(wall, 8), half, half + 4),
  ), 'plastic');
  for (const z of L.CYL_Z) airbox.mesh(ring(27, 21, -9, 5, 1).rotateY(Math.PI / 2).rotateZ(L.CARB_AXIS - L.TILT).translate(mx, my, z), 'rubber');

  const filter = a.part({ id: 'filter', name: 'Air filter and lid', system: 'intake', note: 'A flat paper panel under the lid. A clogged one strangles the engine and enriches the mixture.', pull: [0, 170, 0] });
  const [x0, x1] = [-208, mx + 4];
  const n = 48;
  const folds: P2[] = Array.from({ length: n + 1 }, (_, i) => [-half + 8 + (i * (2 * half - 16)) / n, i % 2 ? 336 : 318]);
  const pleat = poly([...folds, ...folds.map(([z, y]) => [z, y + 1.4] as P2).reverse()]);
  filter.mesh(ext(pleat, x0 + 6, x1 - 6, 0, 2, false).rotateY(Math.PI / 2), 'filter');
  const lid = (g: number) => rect(x0 - 10 - g, x1 + 10 + g, -half - 6 - g, half + 6 + g, 16);
  filter.mesh(merge(extY(lid(0), rim, rim + 8, 1), extY(lid(-14), rim + 8, rim + 24, 5)), 'plastic');
  for (const s of [-1, 1]) filter.mesh(pipe([[x1 - 30, rim + 14, s * 90], [x1 + 14, rim + 16, s * 98], [x1 + 56, rim + 4, s * 112]], 19, 30, 24), 'plastic');
  for (const x of [x0 - 2, x1 + 2]) for (const z of [-124, 0, 124]) filter.bolt([x, rim + 8, z], [0, 1, 0], 5);
}

/** Heat exchanger between the crankcase and the oil filter. */
export function buildOilCooler(a: Assembly): void {
  const { FILTER } = a.L;
  const cooler = a.part({
    id: 'oilCooler', name: 'Oil cooler', system: 'cooling',
    note: 'Coolant runs round the oil just before the filter. It warms the oil after a cold start and cools it on a hard run.',
    first: ['oilFilter'], pull: [130, -60, 0],
  });
  const g = cooler.sub();
  g.position.set(...FILTER, 0);
  g.rotation.z = -0.5;
  cooler.mesh(merge(lathe([[0, -24], [30, -24], [36, -21], [36, -3], [33, 0], [0, 0]]).rotateY(Math.PI / 2), ...[-1, 1].map((s) => new T.CylinderGeometry(8, 8, 22, 20).rotateX(Math.PI / 2).translate(-12, 8, s * 42))), 'alloy', g);
  cooler.mesh(merge(...[-18, -13, -8].map((x) => cylX(37, x - 0.8, x + 0.8)), box(-6, -2, -40, -34, -8, 8)), 'darkSteel', g);
}
