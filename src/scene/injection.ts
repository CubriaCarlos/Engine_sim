import type { Assembly, Bank } from './assembly';
import { buildBoots, carbFrame } from './around';
import { box, cylX, cylZ, hole, lathe, merge, ring, ext, rect, type Geo, type P2 } from './kit';

const alongX = (g: Geo) => g.rotateY(Math.PI / 2);

/** Throttle bodies, injectors and rail where a carburetted engine has carburettors. */
export function buildInjection(a: Assembly): void {
  for (const b of a.banks) buildRow(b);
}

function buildRow(b: Bank): void {
  buildBoots(b);
  const { a, L } = b;
  const { CYL, CYL_Z } = L;
  const { spec } = a;
  /** Half the bore, before scaling. */
  const R = (spec.carb.bore * 500) / L.CARB_K;
  const bodies = b.part({
    id: 'carbs', name: 'Throttle bodies', system: 'intake',
    note: 'Plain tubes with a butterfly in each. No slides, no jets: they only let air in, and the computer works out the petrol.',
    data: [['Bore', `${spec.carb.bore * 1000} mm`]], first: ['airbox', 'injectors'], pull: [-190, 90, 0],
  });
  const wall: P2[] = [[R, -34], [23.2, -34], [23.2, -46], [R + 4, -50], [R + 4, -92], [R + 6.5, -95], [R + 6.5, -101], [R, -101], [R, -34]];
  const flies = CYL_Z.map((z) => {
    const g = carbFrame(L, bodies, z);
    bodies.mesh(merge(
      alongX(lathe(wall, 40)),
      cylZ(6.5, R, R + 13, -68, 0), cylZ(6.5, -R - 13, -R, -68, 0),
      // Where the injector plugs in.
      ring(8.5, 5.6, 0, 10).rotateX(-Math.PI / 2).translate(0, R + 1, 0).rotateZ(0.5).translate(-48, 0, 0),
    ), 'carb', g);
    bodies.mesh(alongX(lathe([[R, -101], [R + 0.5, -107], [R + 4, -115], [R + 13, -120], [R + 14, -119], [R + 5.5, -113], [R + 2, -106], [R + 1.5, -100]], 40)), 'plastic', g);
    const fly = bodies.sub(g);
    fly.position.set(-68, 0, 0);
    bodies.mesh(cylX(R - 0.2, -0.8, 0.8, 0, 0, 40), 'brass', fly);
    bodies.mesh(cylZ(3, -R - 11, R + 11), 'steel', fly);
    return fly;
  });
  // Throttle position sensor on one end of the shaft, cable drum on the other.
  const ends = carbFrame(L, bodies, 0);
  const [z0, z1] = [CYL_Z[0] - R, CYL_Z.at(-1)! + R];
  bodies.mesh(merge(box(-82, -54, -12, 12, z0 - 24, z0 - 12), box(-76, -60, 12, 22, z0 - 22, z0 - 14)), 'plastic', ends);
  bodies.mesh(ext(hole(rect(-15, 15, -15, 15, 14), 0, 0, 3), z1 + 13, z1 + 19, 1).translate(-68, 0, 0), 'plate', ends);
  if (CYL_Z.length > 1) bodies.mesh(merge(cylZ(4, CYL_Z[0], CYL_Z.at(-1)!, -88, -R - 7), cylZ(3, z0 - 12, z1 + 13, -68, 0)), 'steel', ends);

  const inj = b.part({
    id: 'injectors', name: CYL.length > 1 ? 'Injectors and fuel rail' : 'Injector', system: 'intake',
    note: 'A solenoid valve per cylinder with petrol waiting behind it under pressure. The computer decides how many thousandths of a second to hold it open.',
    data: [['Fuel pressure', `${spec.injection!.pressure} kPa${spec.est?.includes('pressure') ? ' (estimated)' : ''}`]], pull: [-60, 150, 0],
  });
  for (const z of CYL_Z) {
    const g = carbFrame(L, inj, z);
    const s = inj.sub(g);
    s.position.set(-48, 0, 0);
    s.rotation.z = 0.5;
    const upright = (pts: P2[]) => lathe(pts, 24).rotateX(-Math.PI / 2);
    inj.mesh(upright([[0, R - 2], [2.6, R - 2], [3.4, R + 2], [5.4, R + 4], [5.4, R + 14], [0, R + 14]]), 'steel', s);
    inj.mesh(merge(upright([[7, R + 14], [8, R + 15], [8, R + 32], [6, R + 34], [0, R + 34]]), box(5, 20, R + 20, R + 31, -5, 5)), 'plastic', s);
    inj.mesh(upright([[5, R + 34], [5, R + 40], [0, R + 40]]), 'brass', s);
  }
  const g = carbFrame(L, inj, 0);
  const top: P2 = [-48 - (R + 46) * Math.sin(0.5), (R + 46) * Math.cos(0.5)];
  const reach = CYL_Z.length > 1 ? 16 : 22;
  inj.mesh(merge(cylZ(8.5, CYL_Z[0] - reach, CYL_Z.at(-1)! + reach, ...top), cylZ(5, CYL_Z.at(-1)! + reach, CYL_Z.at(-1)! + reach + 16, ...top)), 'alloy', g);

  a.animate.push((v) => flies.forEach((fly, i) => (fly.rotation.z = -v.fly[CYL[i]])));
}
