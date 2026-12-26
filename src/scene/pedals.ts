import type { EngineSpec } from '../sim/spec';
import type { Assembly } from './assembly';
import { gearboxPlan } from './gearbox';
import { box, cylY, cylZ, ext, merge, outline, pipe, poly, ring, type Circle, type Geo, type P2, type P3 } from './kit';
import type { Layout } from './layout';

/** How far a pedal turns at full travel, rad. */
const SWING = { gear: 0.13, brake: 0.16 };
/** Footrest to toe, and the short arms that work the linkages. */
const REACH = { gear: 148, brake: 110, gearArm: 38, spindleArm: 34, rodArm: 34, pushArm: 30 };

const plate = (cs: Circle[], z: P2): Geo => ext(outline(cs), ...z, 1);
const at = ([x, y]: P2, r: number): Circle => ({ x, y, r });

/** The brake pedal's toe pad sits this far below the footrest, to get under the clutch cover. */
const DIP = 38;

/** Both pedals turn on the footrests, a hand's breadth below the swingarm's pivot. */
const footrest = ({ REAR: { pivot: [px, py] } }: Pick<Layout, 'REAR'>): P2 => [px + 8, py - 42];

/** The back brake's end of the job: what the brake pedal pulls or pushes on, at rest. */
export function brakeWork(L: Pick<Layout, 'REAR' | 'SHELLS'>) {
  const [x, y] = footrest(L);
  const z = L.SHELLS[0].z[1] + 38;
  return {
    z,
    /** Eye of the rod to a drum, and how far it comes forward. */
    rod: [x, y + REACH.rodArm] as P2, pulls: REACH.rodArm * SWING.brake,
    /** Where the hose leaves the master cylinder. */
    hose: [x - REACH.pushArm, y + 92, z] as P3,
  };
}

/** The foot controls, hung on the frame. The brake works the drum's rod or a master cylinder, whichever the wheel has. */
export function buildPedals(a: Assembly): void {
  gearPedal(a);
  brakePedal(a);
}

const rubberBar = (r: number, z0: number, z1: number, x: number, y: number): Geo => {
  const n = Math.round((z1 - z0) / 7);
  return merge(cylZ(r - 1, z0, z1, x, y, 20), ...Array.from({ length: n }, (_, i) => cylZ(r, z0 + (i + 0.2) * ((z1 - z0) / n), z0 + (i + 0.75) * ((z1 - z0) / n), x, y, 20)));
};

function gearPedal(a: Assembly): void {
  const { L, spec } = a;
  const { pivot: [px, py], z: chain } = L.REAR;
  const [x, y] = footrest(L);
  const [sx, sy] = gearboxPlan(L, spec).spindle;
  const pedal = a.part({
    id: 'gearPedal', name: 'Gear pedal', system: 'drive', works: 'shift',
    note: 'Toe on top and press for first, toe underneath and lift for the rest. It springs back to the middle after every push.',
    data: [['Keys', 'Q down, E up']], pull: [-60, -30, -260],
  }, null, a.chassis);
  // Everything on this side has to stay outside the chain, and the lever outside the sprocket cover's bolts too.
  const hang: P2 = [chain - 24, chain - 18];
  const lever: P2 = [chain - 42, chain - 35];
  const crankAt: P2 = [chain - 33.5, chain - 27];
  const rod = chain - 48;
  pedal.mesh(merge(cylZ(11, hang[1] - 1, L.SHELLS[0].z[0] - 16, px, py), plate([at([px, py], 17), at([x, y], 15)], hang)), 'alloy');
  pedal.mesh(merge(cylZ(10, hang[0] - 5, hang[0], px, py, 6), cylZ(7.5, chain - 126, hang[0], x, y), ring(12, 7.5, lever[1] + 1, hang[0] - 1, 0.6, x, y)), 'steel');
  pedal.mesh(rubberBar(12, chain - 128, lever[0] - 14, x, y), 'rubber');

  const arm = pedal.sub();
  arm.position.set(x, y, 0);
  const toe: P2 = [REACH.gear, sy - 4 - y];
  const low: P2 = [0, -REACH.gearArm];
  pedal.mesh(merge(plate([at([0, 0], 13), at(toe, 7.5)], lever), plate([at([0, 0], 11), at(low, 7)], lever), ring(13, 7.5, lever[0] - 5, lever[1] + 0.5, 0.6)), 'alloy', arm);
  pedal.mesh(cylZ(4.5, lever[0] - 48, lever[1] + 2, ...toe), 'steel', arm);
  pedal.mesh(rubberBar(9, lever[0] - 50, lever[0] - 4, ...toe), 'rubber', arm);

  const crank = pedal.sub();
  crank.position.set(sx, sy, 0);
  const end: P2 = [0, -REACH.spindleArm];
  pedal.mesh(plate([at([0, 0], 11), at(end, 7)], crankAt), 'alloy', crank);

  const link = pedal.sub();
  const [from, to]: [P2, P2] = [[x + low[0], y + low[1]], [sx, sy + end[1]]];
  pedal.mesh(merge(pipe([[...from, rod], [...to, rod]], 3.4, 4, 10), ...[from, to].flatMap((p) => [ring(7, 3, rod - 4, rod + 4, 0.8, ...p), cylZ(3.2, rod - 6, p === from ? lever[1] + 2 : crankAt[1] + 2, ...p, 12)])), 'steel', link);
  a.animate.push((v) => {
    const turn = v.foot * SWING.gear;
    const push = REACH.gearArm * Math.sin(turn);
    arm.rotation.z = turn;
    crank.rotation.z = Math.asin(push / REACH.spindleArm);
    link.position.x = push;
  });
}

function brakePedal(a: Assembly): void {
  const { L } = a;
  const { pivot: [px, py], brake } = L.REAR;
  const [x, y] = footrest(L);
  const right = L.SHELLS[0].z[1];
  const work = brakeWork(L);
  const disc = brake.kind === 'disc';
  const pedal = a.part({
    id: 'brakePedal', name: 'Brake pedal', system: 'drive', works: 'brake',
    note: disc ? 'Pushes a little piston that squeezes fluid down the hose to the caliper. It works the back wheel, the lever on the bars the front.'
      : 'Pulls the long rod to the drum. It works the back wheel, the lever on the bars the front.',
    data: [['Key', 'Down arrow, held']], pull: [-60, -30, 260],
  }, null, a.chassis);
  const hang: P2 = [right + 17, right + 23];
  const lever: P2 = [work.z - 4, work.z + 4];
  const back = x - REACH.pushArm;
  pedal.mesh(plate([at([x, y], 15), at([px, py], 17), ...(disc ? [at([back, y + 68], 12)] : [])], hang), 'alloy');
  pedal.mesh(merge(cylZ(10, hang[1], hang[1] + 5, px, py, 6), cylZ(7.5, hang[1], right + 126, x, y), ring(12, 7.5, hang[1] + 1, lever[0] - 1, 0.6, x, y)), 'steel');
  pedal.mesh(rubberBar(12, lever[1] + 14, right + 128, x, y), 'rubber');

  const arm = pedal.sub();
  arm.position.set(x, y, 0);
  const toe: P2 = [REACH.brake, -DIP];
  const short: P2 = disc ? [-REACH.pushArm, 0] : [0, REACH.rodArm];
  pedal.mesh(merge(
    plate([at([0, 0], 13), at(toe, 7.5)], lever), plate([at([0, 0], 11), at(short, 7)], lever), ring(13, 7.5, lever[0] - 0.5, lever[1] + 5, 0.6),
    ext(poly([[-15, -4], [15, -4], [15, 3], [-15, 3]], 2), lever[1] - 2, lever[1] + 36, 1).translate(...toe, 0),
    ...[-10, -3.5, 3, 9.5].map((r) => box(r, r + 2.4, 2, 5, lever[1] + 3, lever[1] + 34).translate(...toe, 0)),
  ), 'alloy', arm);
  pedal.mesh(cylZ(3.4, lever[0] - 3, lever[1] + (disc ? 4 : 10), ...short, 12), 'steel', arm);

  const push = pedal.sub();
  if (disc) {
    const [bottom, top] = [y + 30, y + 84];
    pedal.mesh(merge(cylY(10, bottom, top, back, work.z), ...[bottom + 14, top - 14].map((h) => box(back - 7, back + 7, h - 6, h + 6, hang[1], work.z - 6))), 'darkSteel');
    pedal.mesh(merge(cylY(8.5, bottom - 10, bottom, back, work.z), cylY(7, bottom - 13, bottom - 9, back, work.z)), 'rubber');
    pedal.mesh(cylY(6.5, top, top + 8, back, work.z, 6), 'bolt');
    pedal.mesh(cylY(3, y - 2, bottom + 6, back, work.z, 12), 'steel', push);
  }
  a.animate.push((v) => {
    const turn = v.brake * SWING.brake;
    arm.rotation.z = -turn;
    push.position.y = REACH.pushArm * Math.sin(turn);
  });
}

/** Where the toes go and what has to stay out of their way, for the tests. */
export const toes = (L: Layout, spec: EngineSpec): { gear: P2; brake: P2 } => {
  const [x, y] = footrest(L);
  return { gear: [x + REACH.gear, gearboxPlan(L, spec).spindle[1] - 4], brake: [x + REACH.brake, y - DIP] };
};
