import type { Assembly } from '../../scene/assembly';
import { cylZ, disc, ext, hole, lathe, merge, outline, pipe, poly, ring, type Geo } from '../../scene/kit';
import { brakeWork } from '../../scene/pedals';
import { beam, framePlates, mountWheel, rearAxle, tyreName } from '../../scene/rear';
import { TAU } from '../../sim/spec';

const arms = (n: number, f: (angle: number) => Geo): Geo[] => Array.from({ length: n }, (_, i) => f((i * TAU) / n));

/** Everything is on the left: sprocket, arm, disc. The wheel goes on from the right, like a car's. */
export function buildSingleArm(a: Assembly): void {
  const { L, spec } = a;
  const { pivot: [px, py], rim, spokes, brake } = L.REAR;
  const [ax, ay] = rearAxle(L, spec);

  const arm = a.part({
    id: 'swingarm', name: 'Single-sided swingarm', system: 'drive',
    note: 'One thick arm instead of two thin ones. The hub at its end is a ring you can turn to set the chain tension.',
    first: ['chain', 'rearWheel', 'rearSprocket', 'rearBrake', 'gearPedal', 'brakePedal'], pull: [-260, -30, -60],
  }, null, a.chassis);
  arm.mesh(merge(
    beam([[[px + 16, py, -96], 50, 34], [[px - 40, py - 2, -110], 60, 36], [[px - 130, (py + ay) / 2, -112], 66, 36], [[ax + 190, ay, -109], 76, 28], [[ax + 130, ay, -105], 96, 19], [[ax + 60, ay, -105], 120, 19]]),
    ext(hole(outline([{ x: ax, y: ay, r: 80 }, { x: ax + 84, y: ay, r: 60 }]), ax, ay, 52), -114, -96, 2), ring(74, 50, -100, -50, 2, ax, ay),
    cylZ(25, -106, 82, px, py), beam([[[px + 14, py, 70], 44, 24], [[px - 20, py, 70], 40, 24]]),
  ), 'alloy');
  arm.mesh(merge(ring(66, 52, -115.5, -113, 0.6, ax, ay), cylZ(8, -110, 134, px, py)), 'steel');
  framePlates(a, arm);

  const stop = a.part({
    id: 'rearBrake', name: 'Rear brake', system: 'drive', note: 'The disc sits between the arm and the wheel, so it stays put when the wheel comes off.',
    data: [['Disc', `${brake.dia} mm`]], first: ['rearWheel'], pull: [0, 0, 210],
  }, null, a.chassis);
  const g = stop.sub();
  const { hose } = brakeWork(L);
  g.position.set(ax, ay, 0);
  const spin = stop.sub(g);
  const plate = hole(disc(0, 0, brake.dia / 2), 0, 0, brake.dia / 2 - 36);
  for (let i = 0; i < 36; i++) {
    const r = brake.dia / 2 - 18 + 10 * Math.sin((i * TAU) / 6);
    hole(plate, r * Math.cos((i * TAU) / 36), r * Math.sin((i * TAU) / 36), 3.2);
  }
  stop.mesh(ext(plate, -44, -39, 0, 48), 'plate', spin);
  stop.mesh(merge(ext(hole(disc(0, 0, brake.dia / 2 - 34), 0, 0, 20), -43, -40), lathe([[14, -50], [46, -50], [46, -30], [14, -30]]), ...arms(4, (b) => cylZ(6, -32, 4, 34 * Math.cos(b), 34 * Math.sin(b), 16))), 'darkSteel', spin);
  const at = 2.2;
  const r = brake.dia / 2 - 16;
  const [cx, cy] = [r * Math.cos(at), r * Math.sin(at)];
  stop.mesh(merge(
    ext(poly([[-30, -20], [30, -20], [30, 28], [-30, 28]], 8), -66, -46, 2).rotateZ(at - Math.PI / 2).translate(cx, cy, 0),
    ext(poly([[-26, -16], [26, -16], [26, 28], [-26, 28]], 7), -37, -21, 2).rotateZ(at - Math.PI / 2).translate(cx, cy, 0),
    ext(poly([[-22, 18], [22, 18], [22, 28], [-22, 28]], 3), -48, -35, 1).rotateZ(at - Math.PI / 2).translate(cx, cy, 0),
    ext(outline([{ x: cx * 0.9, y: cy * 0.9, r: 14 }, { x: cx * 0.6, y: cy * 0.6, r: 14 }]), -74, -64, 1),
  ), 'darkSteel', g);
  stop.mesh(pipe([[cx + 6, cy + 20, -58], [cx + 60, cy + 6, -76], [44, 88, -86], [190, 54, -102], [px - ax - 70, py - ay + 52, -92], [px - ax - 34, py - ay + 56, 0], [hose[0] - ax - 8, hose[1] - ay + 14, hose[2] - 40], [hose[0] - ax, hose[1] - ay + 12, hose[2] - 6], [hose[0] - ax, hose[1] - ay, hose[2]]], 3, 90, 8), 'rubber', g);

  const wheel = a.part({
    id: 'rearWheel', name: 'Back wheel', system: 'drive', note: 'Four nuts and it slides off to the right. Chain and brake stay where they are.',
    data: [['Tyre', tyreName(spec)], ['Radius', `${Math.round(spec.wheelR * 1000)} mm`]], first: ['silencer'], pull: [-60, 0, 420],
  }, null, a.chassis);
  const ws = wheel.sub();
  ws.position.set(ax, ay, 0);
  mountWheel(wheel, ws, spec, rim, spokes, 56);
  wheel.mesh(merge(
    lathe([[22, -29], [52, -29], [58, -18], [58, 18], [50, 26], [26, 30], [22, 30]], 64),
    ...arms(4, (b) => ring(11, 7, 24, 31, 0.5, 34 * Math.cos(b), 34 * Math.sin(b))),
  ), 'wheel', ws);
  wheel.mesh(merge(...arms(4, (b) => cylZ(8, 27, 39, 34 * Math.cos(b), 34 * Math.sin(b), 6))), 'bolt', ws);
  a.animate.push((v) => {
    ws.rotation.z = spin.rotation.z = -v.wheel;
  });
}
