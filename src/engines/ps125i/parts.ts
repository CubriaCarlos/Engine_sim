import * as T from 'three';
import type { Side } from '../../sim/spec';
import { buildThermostat } from '../../scene/around';
import type { Assembly } from '../../scene/assembly';
import { buildPistons, planOf, webShape } from '../../scene/bottom';
import { Chain, Loop } from '../../scene/chain';
import { box, curve, cut, cylX, cylY, cylZ, disc, ext, extY, gear, hole, lathe, latheY, merge, meshPhase, outline, pipe, poly, rect, ring, spring, sprocketShape, strip, type Circle, type Geo, type P2, type P3 } from '../../scene/kit';
import { HEAD_DECK, type Row } from '../../scene/layout';
import { mountWheel, tyreName } from '../../scene/rear';
import type { Cams } from '../../sim/cam';
import { DEG } from '../../sim/spec';
import { AXLE, COUNTER, PULLEY } from './layout';

const TAU = Math.PI * 2;
const at = ([x, y]: P2, r: number): Circle => ({ x, y, r });
const arms = (n: number, f: (angle: number) => Geo): Geo[] => Array.from({ length: n }, (_, i) => f((i * TAU) / n));

/** Case outlines, anticlockwise. */
const CHAMBER: Circle[] = [at([62, -22], 11), at([50, 46], 11), at([-6, 6], 60), at([-34, -46], 36), at([24, -56], 28)];
const BELT_CASE: Circle[] = [at([0, 0], 70), at(PULLEY, 80)];
const GEAR_CASE: Circle[] = [at([-246, 10], 34), at([-300, -8], 54), at(AXLE, 52)];

export function buildCases(a: Assembly): void {
  const { L, spec } = a;
  const shell = (o: Circle[], t: number) => cut(outline(o), outline(o, -t));
  const left = a.part({
    id: 'leftCase', name: 'Left crankcase and swingarm', system: 'bottom', vital: true,
    note: 'One long casting: half the crank chamber at the front, the belt drive down its side and the final gears at the back. The whole engine pivots on the frame and carries the rear wheel.',
    data: [['Displacement', `${(spec.vSwept * 1e6).toFixed(1)} cc`], ['Engine weight', '31 kg']],
    first: ['rightCase', 'variator', 'drivenPulley', 'finalGears', 'crank'], pull: [0, 0, -260],
  });
  const back = outline(BELT_CASE, -3);
  for (const [c, r] of [[[0, 0], 20], [PULLEY, 14]] as [P2, number][]) hole(back, ...c, r);
  left.mesh(merge(
    ext(shell(CHAMBER, 6), -61, -0.3, 1), ext(back, -66, -60, 1), ext(shell(BELT_CASE, 5), -112, -61, 1),
    ext(shell(GEAR_CASE, 6), -62, -10, 1), ext(outline(GEAR_CASE, -3), -62, -56),
    ring(26, 20, -42, -28, 0.6), ...arms(5, (b) => box(24, 56, -2.5, 2.5, -60, -44).rotateZ(b + 0.5)),
    // Where the frame holds it.
    ...[-46, -20].map((z) => ext(hole(outline([at([44, -92], 12), at([30, -70], 14), at([0, -70], 14)]), 44, -92, 6), z, z + 10, 1)),
  ), 'caseGrey');

  const right = a.part({
    id: 'rightCase', name: 'Right crankcase', system: 'bottom', vital: true,
    note: 'Bolts to the left half through the middle of the crank chamber.',
    first: ['barrel', 'rightCover', 'rotor', 'starterGears', 'oilPump', 'headers', 'starterMotor'], pull: [0, 0, 240],
  });
  const wall = outline(CHAMBER, -3);
  hole(wall, 0, 0, 20);
  right.mesh(merge(
    ext(shell(CHAMBER, 6), 0.3, 46, 1), ext(wall, 40, 46), ring(26, 20, 28, 42, 0.6),
    ext(cut(outline(coverLine(L)), outline(coverLine(L), -5)), 44, 58, 0.8),
  ), 'caseGrey');
  for (const [x, y] of [[64, 48], [-56, 44], [-68, -34], [-30, -84], [36, -84], [72, -30]] as P2[]) {
    right.mesh(cylZ(7, 0.3, 30, x, y, 20), 'caseGrey');
    left.mesh(cylZ(7, -30, -0.3, x, y, 20), 'caseGrey');
    right.bolt([x, y, 30], [0, 0, 1], 6);
  }

  const strainer = a.part({
    id: 'strainer', name: 'Oil screen and drain bolt', system: 'bottom', note: 'A wire screen behind a cap is all the filter it has. Clean it when you change the oil.',
    data: [['Oil', '0.9 l, 10W-40']], pull: [0, -90, 0],
  });
  strainer.mesh(latheY([[0, -96], [9, -96], [9, -92], [17, -92], [17, -84], [0, -84]]).translate(-10, 0, 14), 'alloy');
  strainer.mesh(latheY([[11, -84], [11.6, -84], [9, -62], [8.4, -62]]).translate(-10, 0, 14), 'brass');
  strainer.mesh(cylY(7, -99, -95, -10, 14, 6), 'bolt');

  const gears = a.part({
    id: 'finalGears', name: 'Final reduction gears', system: 'left',
    note: 'Two pairs of gears in their own oil take the clutch down to wheel speed. There is no gearbox: the belt does the rest.',
    data: [['First pair', '12 : 47'], ['Second pair', '12 : 35'], ['Together', `${spec.finalDrive.toFixed(2)} : 1`]], first: ['gearCover', 'clutchBell'], pull: [0, 0, 130],
  });
  const dir1 = Math.atan2(COUNTER[1] - PULLEY[1], COUNTER[0] - PULLEY[0]);
  const dir2 = Math.atan2(AXLE[1] - COUNTER[1], AXLE[0] - COUNTER[0]);
  const m1 = (2 * Math.hypot(COUNTER[0] - PULLEY[0], COUNTER[1] - PULLEY[1])) / 59;
  const m2 = (2 * Math.hypot(AXLE[0] - COUNTER[0], AXLE[1] - COUNTER[1])) / 47;
  const [input, counter, axle] = [PULLEY, COUNTER, AXLE].map(([x, y]) => {
    const g = gears.sub();
    g.position.set(x, y, 0);
    return g;
  });
  gears.mesh(merge(gear(12, m1, -52, -38, 5), cylZ(7, -190, -20)), 'gear', input);
  gears.mesh(merge(gear(47, m1, -51, -39, 8, 5), gear(12, m2, -38, -18, 5), cylZ(8, -58, -12)), 'gear', counter);
  gears.mesh(merge(gear(35, m2, -35, -20, 12, 5), cylZ(12, -58, 34), ring(17, 11, -56, -46), ring(17, 11, -10, 0)), 'gear', axle);
  gears.mesh(merge(...arms(12, (b) => box(11.5, 13.4, -1.4, 1.4, 2, 34).rotateZ(b))), 'steel', axle);
  const p1 = meshPhase(12, 0, 47, dir1);
  const p2 = meshPhase(12, p1, 35, dir2);
  a.animate.push((v) => {
    input.rotation.z = -v.clutch;
    counter.rotation.z = (v.clutch * 12) / 47 + p1;
    axle.rotation.z = -(v.clutch * 12 * 12) / (47 * 35) + p2;
  });

  const cap = a.part({ id: 'gearCover', name: 'Final gear cover', system: 'left', note: 'Behind the wheel. It has its own drain bolt and its own drop of oil.', data: [['Oil', 'Own supply, 10W-40 (estimated)']], first: ['rearWheel', 'rearBrake'], pull: [0, 0, 170] });
  const lid = outline(GEAR_CASE);
  hole(lid, ...AXLE, 14);
  cap.mesh(merge(ext(lid, -9.7, -3, 1.5), ring(22, 14, -4, 6, 1, ...AXLE), cylZ(13, -4, 2, ...COUNTER)), 'cover');
  for (const [x, y] of [[-240, 40], [-300, 46], [-370, 50], [-408, 14], [-396, -36], [-330, -58], [-268, -46]] as P2[]) cap.bolt([x, y, -3], [0, 0, 1], 6);
}

/** The wheel bolts straight onto the last shaft of the gears, and hangs from that side only. */
export function buildWheel(a: Assembly): void {
  const { L, spec } = a;
  const { z, rim, spokes, brake } = L.REAR;
  const wheel = a.part({
    id: 'rearWheel', name: 'Back wheel', system: 'drive', note: 'Slides onto the splines of the last gear shaft, with one big nut to hold it. Small wheel, so it needs less gearing.',
    data: [['Tyre', tyreName(spec)], ['Radius', `${Math.round(spec.wheelR * 1000)} mm`]], first: ['silencer'], pull: [-60, 0, 380],
  });
  const ws = wheel.sub();
  ws.position.set(...AXLE, 0);
  const middle = wheel.sub(ws);
  middle.position.z = z;
  const drum = brake.dia / 2;
  mountWheel(wheel, middle, spec, rim, spokes, drum + 8);
  wheel.mesh(lathe([[13.6, 26], [13.6, 34], [24, 38], [drum + 2, 38], [drum + 8, 32], [drum + 8, 5], [drum, 5], [drum, 26]], 64), 'wheel', ws);
  wheel.mesh(merge(ring(20, 9, 38, 41, 0.6), cylZ(14, 41, 53, 0, 0, 6), cylZ(9, 34, 58)), 'bolt', ws);
  a.animate.push((v) => {
    ws.rotation.z = -v.wheel;
  });

  const stop = a.part({
    id: 'rearBrake', name: 'Rear brake', system: 'drive', works: 'brake',
    note: 'The left lever on the bars pulls the cable, the cable pulls the arm, and the arm turns a cam that pushes two shoes against the inside of the hub.', data: [['Drum', `${brake.dia} mm`]], first: ['rearWheel'], pull: [0, 0, 150],
  });
  const g = stop.sub();
  g.position.set(...AXLE, 0);
  const shoe = (r0: number, r1: number, from: number): T.Shape => {
    const s = new T.Shape();
    s.absarc(0, 0, r1, from, from + 2.6, false);
    s.absarc(0, 0, r0, from + 2.6, from, true);
    s.closePath();
    return s;
  };
  const sides = [0.27, 0.27 + Math.PI];
  stop.mesh(merge(...sides.flatMap((b) => [ext(shoe(drum - 10, drum - 5, b), 4, 24), ext(shoe(drum - 26, drum - 9, b), 12, 16)])), 'alloy', g);
  stop.mesh(merge(...sides.map((b) => ext(shoe(drum - 5, drum - 1, b), 4, 24))), 'lining', g);
  // The cam's shaft goes past the end of the gear case, to an arm on the far side.
  const cam = stop.sub(g);
  cam.position.set(-60, 0, 0);
  const long = 56;
  const slant = 0.5;
  const eye: P2 = [-long * Math.sin(slant), -long * Math.cos(slant)];
  stop.mesh(merge(box(-4.5, 4.5, -7, 7, 2, 22), cylZ(4.5, -22, 3)), 'steel', cam);
  stop.mesh(merge(ext(outline([{ x: 0, y: 0, r: 8 }, { x: eye[0], y: eye[1], r: 6 }]), -20, -15, 0.8), cylZ(3.4, -24, -13, ...eye, 12)), 'alloy', cam);
  stop.mesh(ring(7.5, 4.6, -14, 1, 0.6, -60, 0), 'alloy', g);
  const cable = stop.sub(g);
  const from: P3 = [-60 + eye[0], eye[1], -22];
  stop.mesh(pipe([from, [-20, -70, -26], [40, -84, -32]], 1.3, 20, 8), 'steel', cable);
  stop.mesh(merge(pipe([[36, -83, -31.6], [90, -96, -40], [200, -120, -52], [330, -140, -56]], 3.4, 40, 10), cylZ(6, -36, -27, 40, -84, 6)), 'rubber', g);
  a.animate.push((v) => {
    const pull = 9 * v.brake;
    cam.rotation.z = pull / long;
    cable.position.x = pull;
  });
  stop.mesh(merge(cylZ(7, -3, 22, 48, 0), ...[-16, 16].map((y) => cylX(1.8, -40, 40, y, 14, 8))), 'steel', g);
}

const coverLine = (L: Row): Circle[] => [at([0, 0], 70), at(L.IDLER, 42), at(L.MOTOR, 18), at(L.OIL_PUMP, 36)];

export function buildCrank(a: Assembly): void {
  const { L, spec: { teeth: TEETH, bore, stroke } } = a;
  const [bank] = a.banks;
  const crank = bank.part({
    id: 'crank', name: 'Crankshaft', system: 'bottom', vital: true,
    note: 'Two discs pressed onto a pin, with a one-piece rod trapped between them. It turns in ball bearings. The belt pulley sits on the left end, the alternator on the right.',
    data: [['Stroke', `${(stroke * 1000).toFixed(1)} mm`], ['Bore', `${(bore * 1000).toFixed(1)} mm`], ['Main bearings', '2, ball (estimated)']],
    first: ['rightCase', 'pistons', 'camChain', 'variator'], pull: [0, 0, 190],
  }, 'leaned');
  const spin = crank.sub();
  const web = webShape(L);
  crank.mesh(merge(
    ext(web, -27, -13, 1.2), ext(web, 13, 27, 1.2), cylZ(13, -14, 14, 0, L.CRANK_R),
    lathe([[0, -146], [9, -146], [10, -144], [10, -62], [13, -58], [16, -28]]), lathe([[16, 28], [14, 60], [11, 66], [9, 98], [0, 98]]),
  ), 'forged', spin);
  crank.mesh(merge(
    ext(sprocketShape(TEETH.crankSprocket, L.CAM_PITCH, 12), L.CHAIN_Z - 3, L.CHAIN_Z + 3, 0.4),
    ext(sprocketShape(TEETH.oilPumpDrive, L.PUMP_PITCH, 12), 47.5, 50.5, 0.4),
  ), 'gear', spin);
  a.animate.push((v) => (spin.rotation.z = -v.crank));

  const mains = a.part({ id: 'mains', name: 'Main ball bearings', system: 'bottom', vital: true, note: 'No pressurised shells here: a splash of oil is all a ball bearing needs.', first: ['crank'], pull: [0, -90, 0] });
  for (const s of [-1, 1]) {
    mains.mesh(merge(ring(26, 22.6, s * 34.5 - 6, s * 34.5 + 6, 0.6), ring(18.6, 15.2, s * 34.5 - 6, s * 34.5 + 6, 0.6)), 'steel');
    mains.mesh(merge(...arms(9, (b) => new T.SphereGeometry(2.9, 12, 8).translate(20.6 * Math.cos(b), 20.6 * Math.sin(b), s * 34.5))), 'plate');
  }
  buildPistons(bank);

  const pump = a.part({
    id: 'oilPump', name: 'Oil pump', system: 'bottom', vital: false, note: 'A chain from the crank turns it. It feeds the big end and the camshaft, the rest lives on splash.',
    data: [['Drive', 'Chain, tooth counts estimated']], first: ['rightCover', 'starterGears'], pull: [0, 0, 120],
  });
  const [px, py] = L.OIL_PUMP;
  pump.mesh(merge(cylZ(22, 30, 45, px, py), box(px - 26, px + 26, py - 5, py + 5, 34, 42)), 'alloy');
  const wheel = pump.sub();
  wheel.position.set(px, py, 0);
  const spr = sprocketShape(TEETH.oilPumpDriven, L.PUMP_PITCH, 5);
  for (const b of [0, 1, 2, 3, 4]) hole(spr, 16 * Math.cos((b * TAU) / 5), 16 * Math.sin((b * TAU) / 5), 5);
  pump.mesh(merge(ext(spr, 47.5, 50.5, 0.4), cylZ(5, 40, 53)), 'gear', wheel);
  const chain = new Chain(pump, [{ x: px, y: py, r: L.OIL_DRIVEN_R }, { x: 0, y: 0, r: L.OIL_DRIVE_R }], L.PUMP_PITCH, 5, 49);
  a.animate.push((v) => {
    wheel.rotation.z = (-v.crank * TEETH.oilPumpDrive) / TEETH.oilPumpDriven;
    chain.move(-v.crank * L.OIL_DRIVE_R);
  });
}

/** Rocker geometry on the exhaust side, head frame. The intake side is its mirror image. */
const CAM: P2 = [0, 238];
const PIVOT: P2 = [17.5, 263.5];
const PAD: P2 = [4, 257.5];
const STEM = 78;
/** Lobes stand either side of the valves' plane. */
const LOBE = { in: -9, ex: 9 };
const sign = (side: Side) => (side === 'in' ? -1 : 1);

interface Rocker { tip: P2; padR: number; angle: (lift: number) => number }

/** Works out how far a rocker has to turn to push its valve open by a given lift. */
function rockerOf({ SEAT, VALVE_TILT }: Row, baseR: number): Rocker {
  const u: P2 = [Math.sin(VALVE_TILT), Math.cos(VALVE_TILT)];
  const tip: P2 = [SEAT.x + STEM * u[0], SEAT.y + STEM * u[1]];
  const [rx, ry] = [tip[0] - PIVOT[0], tip[1] - PIVOT[1]];
  const along = u[0] * rx + u[1] * ry;
  const across = u[1] * rx - u[0] * ry;
  return {
    tip,
    padR: Math.hypot(PAD[0] - CAM[0], PAD[1] - CAM[1]) - baseR,
    angle: (lift) => {
      let f = lift / across;
      for (let i = 0; i < 4; i++) f -= ((1 - Math.cos(f)) * along + Math.sin(f) * across - lift) / (Math.sin(f) * along + Math.cos(f) * across);
      return f;
    },
  };
}

/** The lobe that gives the physics its lift through that rocker: the inside edge of the path its pad takes round the cam. */
function lobeShape(cams: Cams, side: Side, { padR, angle }: Rocker): T.Shape {
  const n = 360;
  const s = sign(side);
  const path = Array.from({ length: n }, (_, i): P2 => {
    const turn = (i * TAU) / n;
    const f = angle(cams.lift(side, cams.angle(side, (turn / DEG) * 2)));
    const [dx, dy] = [PAD[0] - PIVOT[0], PAD[1] - PIVOT[1]];
    const x = s * (PIVOT[0] + dx * Math.cos(f) + dy * Math.sin(f) - CAM[0]);
    const y = PIVOT[1] - dx * Math.sin(f) + dy * Math.cos(f) - CAM[1];
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  });
  return poly(path.map(([x, y], i): P2 => {
    const [p, q] = [path[(i + n - 1) % n], path[(i + 1) % n]];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [x - ((q[1] - p[1]) / d) * padR, y + ((q[0] - p[0]) / d) * padR];
  }));
}

export function buildTopEnd(a: Assembly): void {
  const { L, spec, cams: lift } = a;
  const [b] = a.banks;
  const { SEAT, VALVE_TILT, CHAIN_Z, zL, zR } = L;
  const { valves: VALVES, teeth: TEETH, lash } = spec;
  const plan = planOf(L);
  const wide = (x: number) => x + L.GROW.x;
  const chainSlot = (x: number) => new T.Path(rect(-x, x, -CHAIN_Z - 8.5, -CHAIN_Z + 8.5, 4).getPoints(6));

  const barrel = b.part({
    id: 'barrel', name: 'Cylinder', system: 'top', vital: true, note: 'Lies almost flat, so it fits under the floor. Water runs round the bore, the cam chain down its left side.',
    data: [['Bore', `${(spec.bore * 1000).toFixed(1)} mm`], ['Lean', '80° from vertical']], first: ['headGasket', 'jacketPipe'], pull: [0, 200, 0],
  }, 'upper');
  const block = hole(plan(64, 96, 14), 0, 0, L.BORE_R + 3.2);
  block.holes.push(chainSlot(29));
  const waist = hole(plan(58, 95, 12), 0, 0, L.BORE_R + 3.2);
  waist.holes.push(chainSlot(27));
  barrel.mesh(merge(extY(block, L.BLOCK_Y, L.BLOCK_Y + 9, 1), extY(waist, L.BLOCK_Y + 8, L.DECK - 8), extY(block, L.DECK - 9, L.DECK, 1)), 'headGrey');
  barrel.mesh(extY(hole(disc(0, 0, L.BORE_R + 3.1), 0, 0, L.BORE_R), L.BLOCK_Y - 8, L.DECK + 0.1, 0.4, 48), 'liner');

  const hg = b.part({ id: 'headGasket', name: 'Head gasket', system: 'top', vital: true, note: 'Seals the combustion from the coolant next door.', first: ['head'], pull: [0, 180, 0] });
  const gs = hole(plan(64, 96, 14), 0, 0, L.BORE_R + 0.4);
  for (const w of [0.6, 1.5, 2.5, 3.7, 4.7, 5.6]) hole(gs, 33 * Math.cos(w), 33 * Math.sin(w), 2.2);
  gs.holes.push(chainSlot(29));
  hg.mesh(extY(gs, HEAD_DECK, L.HEAD_BASE), 'gasket');

  const head = b.part({
    id: 'head', name: 'Cylinder head', system: 'top', vital: true, note: 'One intake valve, one exhaust valve, and a plug that has to come in from the side because the cam is in the way.',
    data: [['Valves', '2'], ['Included angle', '30° (estimated)']], first: ['camshafts', 'headers', 'boots', 'tensioner', 'thermostat', 'plugs'], pull: [0, 260, 0],
  });
  const slab = plan(72, 97, 14);
  slab.holes.push(chainSlot(38));
  const box0 = cut(plan(77, 97, 14), plan(71, 91, 10));
  const post = (z: number): Geo => {
    const s = new T.Shape();
    s.moveTo(-22, 203);
    s.lineTo(22, 203);
    s.lineTo(25, PIVOT[1] + 8);
    s.lineTo(-25, PIVOT[1] + 8);
    s.closePath();
    for (const k of [-1, 1]) hole(s, k * PIVOT[0], PIVOT[1], 5);
    return ext(hole(s, ...CAM, 11), z - 4, z + 4, 0.6);
  };
  const guide = latheY([[2.6, 24], [6, 24], [6, 34], [2.6, 34]], 20);
  const port = (s: number, end: P3) => pipe([[s * SEAT.x, SEAT.y + 2, 0], [s * 22, SEAT.y + 16, 0], [s * 34, end[1] - s * 3, 0], end], s < 0 ? 12.5 : 10.5, 26, 16);
  head.mesh(merge(
    extY(slab, L.HEAD_BASE, 206, 1), extY(box0, 204, L.HEAD_TOP, 1), post(-28), post(26),
    ...[-1, 1].map((s) => guide.clone().rotateZ(-s * VALVE_TILT).translate(s * SEAT.x, SEAT.y, 0)),
    port(-1, [-wide(70), 208, 0]), port(1, [wide(70), 191, 0]),
    merge(ring(23, 17, 0, 14, 1), ring(26, 17, 0, 3, 0.6)).scale(L.CARB_K, L.CARB_K, 1).rotateY(-Math.PI / 2).rotateZ(L.CARB_AXIS).translate(-wide(70), 208, 0),
    merge(ext(hole(poly([[-31, -9], [31, -9], [31, 9], [-31, 9]], 8), 0, 0, 14), 0, 7, 1), ring(19, 14, 0, 9, 1)).rotateY(Math.PI / 2).rotateZ(-0.35).translate(wide(70), 191, 0),
  ), 'headGrey');
  for (const x of [-33, 33]) for (const z of [-28, 28]) head.bolt([x, 207, z], [0, 1, 0], 8);

  const cover = b.part({ id: 'headCover', name: 'Cylinder head cover', system: 'top', note: 'Lift the floor hatch and there it is. Take it off to set the valve clearances.', pull: [0, 130, 0] });
  const prof: P2[] = [[wide(78), L.HEAD_TOP + 1], [wide(77), 284], [wide(66), 294], [-wide(66), 294], [-wide(77), 284], [-wide(78), L.HEAD_TOP + 1]];
  cover.mesh(merge(
    ext(strip(prof, 4), zL(97), zR(97), 1), ext(poly(prof, 2), zL(97), zL(93), 1), ext(poly(prof, 2), zR(93), zR(97), 1),
    extY(cut(plan(81, 101, 15), plan(73, 93, 10)), L.HEAD_TOP + 0.4, L.HEAD_TOP + 6, 1), cylY(11, 292, 302, 0, 14),
  ), 'cover');
  for (const [x, z] of [[-34, -44], [34, -44], [-34, 24], [34, 24]] as P2[]) cover.bolt([x, 294, z], [0, 1, 0], 6);

  // --- Valve gear ---------------------------------------------------------------------
  const valves = b.part({
    id: 'valves', inside: 'head', name: 'Valves and springs', system: 'top', vital: true, note: 'Clearance is the gap between the screw in the rocker and the end of the valve stem.',
    data: [['Intake clearance', `${lash.in.nominal} ± ${lash.in.tol} mm, cold`], ['Exhaust clearance', `${lash.ex.nominal} ± ${lash.ex.tol} mm, cold`]], first: ['head'], pull: [0, 220, 0],
  });
  const rockers = b.part({
    id: 'rockers', name: 'Rockers', system: 'top', vital: true, note: 'One camshaft works both valves through these. Each ends in a screw and lock nut: that is how you set the clearance, no shims to buy.',
    data: [['Leverage', '1.4 (estimated)']], first: ['headCover'], pull: [0, 110, 0],
  });
  rockers.mesh(merge(...[-1, 1].map((k) => cylZ(5, -36, 34, k * PIVOT[0], PIVOT[1]))), 'steel');
  const cams = b.part({
    id: 'camshafts', name: 'Camshaft', system: 'top', vital: true, note: 'One shaft, two lobes, half crank speed.',
    data: [['Lobe height, intake', '29.8 mm'], ['Lobe height, exhaust', '29.5 mm']], first: ['rockers', 'camChain'], pull: [0, 100, 0],
  });
  const shaft = cams.sub();
  shaft.position.set(...CAM, 0);

  const moving = (['in', 'ex'] as Side[]).map((side) => {
    const s = sign(side);
    const r = rockerOf(L, VALVES[side].baseR);
    cams.mesh(ext(lobeShape(lift, side, r), LOBE[side] - 4.5, LOBE[side] + 4.5, 0.4), 'gear', shaft);

    const v = valves.sub();
    v.position.set(s * SEAT.x, SEAT.y, 0);
    v.rotation.z = -s * VALVE_TILT;
    const rh = VALVES[side].dia * 500;
    valves.mesh(latheY([[rh - 1.6, 1.8], [rh + 1.6, 1.8], [rh + 1.6, -3], [rh, -3], [rh, 0]]), 'bearing', v);
    const stem = valves.sub(v);
    valves.mesh(latheY([[0, -1.6], [rh - 0.8, -1.6], [rh, -0.6], [rh, 0.2], [rh - 1.6, 1.8], [6, 5.2], [3.4, 11], [2.4, 18], [2.4, STEM - 0.4], [2, STEM], [0, STEM]]), side === 'in' ? 'steel' : 'forged', stem);
    valves.mesh(latheY([[2.4, 65], [11.5, 65], [11.5, 67.5], [7, 68], [6, 72], [2.4, 72]], 28), 'darkSteel', stem);
    const coil = valves.mesh(spring(9.4, 1.5, 34, 6.5), 'spring', v);
    coil.position.y = 31;

    const arm = rockers.sub();
    arm.position.set(s * PIVOT[0], PIVOT[1], 0);
    const pad: Circle = at([s * (PAD[0] - PIVOT[0]), PAD[1] - PIVOT[1]], r.padR);
    const end: P2 = [s * (r.tip[0] - PIVOT[0]), r.tip[1] - PIVOT[1]];
    const boss = at([end[0] + s * 1.8, end[1] + 7], 5.6);
    const hub = at([0, 0], 8.6);
    const hull = (c: Circle) => hole(outline(c.x < 0 ? [c, hub] : [hub, c], 0, 0.2), 0, 0, 5.1);
    rockers.mesh(merge(ring(8.6, 5.1, -15, 15, 0.6), ext(hull(pad), LOBE[side] - 5, LOBE[side] + 5, 0.6), ext(hull(boss), -5.5, 5.5, 0.8)), 'forged', arm);
    const seat = rockers.sub(arm);
    seat.position.set(...end, 0);
    seat.rotation.z = -s * VALVE_TILT;
    const screw = rockers.sub(seat);
    rockers.mesh(merge(cylY(2.9, 0, 21), new T.CylinderGeometry(5.2, 5.2, 4.4, 6).translate(0, 16, 0)), 'bolt', screw);
    return { side, s, r, stem, coil, arm, screw };
  });
  cams.mesh(merge(cylZ(9, -52, 32), cylZ(11, -32, -23), cylZ(11, 22, 30)), 'gear', shaft);
  const spr = sprocketShape(TEETH.camSprocket, L.CAM_PITCH, 9);
  for (let i = 0; i < 4; i++) hole(spr, 21 * Math.cos((i * TAU) / 4), 21 * Math.sin((i * TAU) / 4), 6);
  cams.mesh(ext(spr, CHAIN_Z - 3, CHAIN_Z + 3, 0.4), 'gear', shaft);
  a.animate.push((v) => {
    shaft.rotation.z = -v.crank / 2;
    for (const m of moving) {
      const h = lift.lift(m.side, lift.angle(m.side, v.theta));
      const lash = v.lash(0, m.side, 0) * v.magnify;
      m.arm.rotation.z = -m.s * m.r.angle(h);
      m.screw.position.y = lash;
      m.stem.position.y = -Math.max(0, h - lash);
      m.coil.scale.y = (34 + m.stem.position.y) / 34;
    }
  });

  const chain = b.part({ id: 'camChain', name: 'Cam chain', system: 'top', vital: true, note: 'Runs up the left side of the cylinder, between the crank and the belt drive.', data: [['Sprockets', `${TEETH.crankSprocket} : ${TEETH.camSprocket} (estimated)`]], first: ['tensioner', 'headCover'], pull: [0, 200, 0] });
  const [c0, c1]: Circle[] = [{ x: 0, y: -L.HEAD_Y, r: L.CRANK_SPROCKET_R }, at(CAM, L.CAM_SPROCKET_R)];
  const loop = new Chain(chain, [c0, c1], L.CAM_PITCH, 7, CHAIN_Z);
  a.animate.push((v) => loop.move(-v.crank * L.CRANK_SPROCKET_R));
  const tens = b.part({ id: 'tensioner', name: 'Cam chain tensioner and guides', system: 'top', vital: true, note: 'A spring-loaded plunger pushes the slipper blade against the slack run.', pull: [-80, 30, 0] });
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 12 }, (_, i): P2 => {
      const t = 0.12 + (0.72 * i) / 11;
      return [s * (c0.r + (c1.r - c0.r) * t + 4), c0.y + (c1.y - c0.y) * t];
    });
    tens.mesh(ext(poly([...pts, ...pts.map(([x, y], i): P2 => [x + s * (2.4 + 2.4 * Math.sin((i / 11) * Math.PI)), y]).reverse()]), CHAIN_Z - 4.5, CHAIN_Z + 4.5, 0.5), s > 0 ? 'slipper' : 'plastic');
  }
  tens.mesh(merge(box(-6, 0, -15, 15, -9, 9), cylX(8, -22, -5), cylX(4, 0, 12)).translate(-wide(64), 116, CHAIN_Z), 'alloy');
  for (const y of [127, 105]) tens.bolt([-wide(70), y, CHAIN_Z], [-1, 0, 0], 5);

  // --- Ignition -------------------------------------------------------------------------
  const plugs = b.part({
    id: 'plugs', name: 'Spark plug', system: 'top', note: 'Pull it after a run to read the mixture: chalky is lean, tan is right, sooty is rich.',
    data: [['Type', 'NGK CR8EH-9'], ['Gap', '0.8 to 0.9 mm'], ['Torque', '12 Nm']], first: ['plugLeads'], pull: [0, 60, 120],
  });
  const lean = (g: Geo): Geo => g.translate(0, -171, 0).rotateX(0.95).translate(0, 173, 11);
  plugs.mesh(lean(merge(cylY(4.6, 175, 195), cylY(6.6, 195, 200), new T.CylinderGeometry(9.2, 9.2, 10, 6).translate(0, 206, 0))), 'plate');
  plugs.mesh(lean(latheY([[0, 246], [3, 246], [4.8, 243], [4.8, 214], [5.6, 211], [0, 211]], 24)), 'porcelain');
  const tip = plugs.mesh(lean(merge(cylY(2.2, 171.5, 176), box(-4.4, -3, 168.6, 176, -1.2, 1.2), box(-4.4, 1.2, 168.6, 169.8, -1.2, 1.2))), 'porcelain');
  const own = (tip.material as T.MeshStandardMaterial).clone();
  tip.userData.base = tip.material = own;
  a.plugTips[0] = own;
  const lead = b.part({ id: 'plugLeads', name: 'Plug cap, lead and coil', system: 'top', note: 'The computer fires the coil from a sensor on the alternator rotor.', data: [['Ignition', 'Fully transistorised (estimated)']], pull: [0, 40, 150] });
  lead.mesh(lean(latheY([[6.4, 214], [9, 214], [9.4, 246], [8, 258], [0, 260]], 28)), 'rubber');
  lead.mesh(pipe(curve([[0, 222, 80], [-2, 236, 96], [-30, 262, 100], [-62, 292, 78]]), 3.4, 40, 10), 'rubber');
  lead.mesh(merge(box(-96, -60, 280, 306, 56, 88), box(-88, -68, 274, 312, 64, 80)), 'plastic');
}

/** Cone angle of the pulley faces, and the length of belt that gives the book's end ratios. */
const SLOPE = Math.tan(14 * DEG);
const REACH = Math.hypot(...PULLEY);
const LOW_R = 22;
/** Belt line on the front pulley at a given ratio. */
function frontRadius(ratio: number, low: number): number {
  const length = 2 * REACH + Math.PI * LOW_R * (1 + low) + (LOW_R * (low - 1)) ** 2 / REACH;
  let r = LOW_R;
  for (let i = 0; i < 6; i++) r = (length - 2 * REACH - (r * (ratio - 1)) ** 2 / REACH) / (Math.PI * (1 + ratio));
  return r;
}

export function buildBeltDrive(a: Assembly): void {
  const { spec } = a;
  const cvt = spec.cvt!;
  const [BELT_W, WORN_W] = cvt.belt;
  const cover = a.part({
    id: 'leftCover', name: 'Belt cover', system: 'left', note: 'Keeps your trousers out of the belt. Air goes in at the front and out at the back, because a belt that runs hot does not last.',
    pull: [0, 0, -210],
  });
  const face = hole(outline(BELT_CASE, -1), ...PULLEY, 70);
  const bosses: P2[] = [[40, 56], [40, -56], [-60, 74], [-60, -66], [-140, 78], [-140, -68], [-222, 84], [-222, -66], [-326, 34], [-326, -18]];
  cover.mesh(merge(
    ext(cut(outline(BELT_CASE), outline(BELT_CASE, -5)), -148, -112, 1), ext(face, -153, -146, 2.4),
    ...bosses.map(([x, y]) => cylZ(6.4, -154, -112, x, y, 20)),
    ...[-34, -17, 0, 17, 34].map((y) => box(-150, -46, y - 2.5, y + 2.5, -158, -150)),
  ), 'cover');
  cover.mesh(merge(
    lathe([[0, -210], [54, -209], [66, -203], [70, -192], [73, -150]], 72).translate(...PULLEY, 0),
    lathe([[0, -164], [34, -163], [42, -159], [44, -151]], 48),
  ), 'coverSmooth');
  for (const [x, y] of bosses) cover.bolt([x, y, -154], [0, 0, -1], 6);

  // The faces are where the belt is, in millimetres to the left of the crank's middle. `Z` fixes the outer front one.
  const Z = -108;
  const cone = (r0: number, r1: number, z: number, s: number): P2[] => [[r0, z + s * SLOPE * r0], [r1, z + s * SLOPE * r1]];

  const drive = a.part({ id: 'driveFace', name: 'Drive face and fan', system: 'left', note: 'The fixed half of the front pulley. Its blades blow cooling air through the case.', first: ['leftCover'], pull: [0, 0, -120] });
  const df = drive.sub();
  drive.mesh(merge(
    lathe([...cone(12, 52, Z, -1), [52, Z - 16], [12, Z - 9]], 64),
    ...arms(16, (b) => box(20, 51, -1.1, 1.1, Z - 29, Z - 11).rotateZ(b)),
  ), 'alloy', df);
  drive.mesh(merge(cylZ(15, Z - 14, Z - 9), cylZ(12, Z - 25, Z - 14, 0, 0, 6)), 'bolt', df);

  const vario = a.part({
    id: 'variator', name: 'Variator and rollers', system: 'left',
    note: 'Six rollers fly outwards as the revs rise, ride up a ramp and squeeze the pulley shut. The belt has nowhere to go but out, and that is your gear change.',
    data: [['Rollers', '6 of 20 mm'], ['Ratio', `${cvt.low} to ${cvt.high}`]], first: ['driveFace', 'belt'], pull: [0, 0, -110],
  });
  const vs = vario.sub();
  vario.mesh(merge(lathe([[11, -72], [50, -72], [50, -70], [40, -68], [11, -66]], 64), cylZ(12, Z + 2, -66), ...arms(3, (b) => box(40, 54, -5, 5, -72, -69).rotateZ(b))), 'plate', vs);
  const slider = vario.sub(vs);
  vario.mesh(merge(
    lathe([...cone(13, 52, 0, 1), [52, 19], [49, 19], [48, 15.4], [16, 8], [16, 27], [13, 27]], 64),
    ...arms(6, (b) => box(17, 50, -1.2, 1.2, 11, 21).rotateZ(b + Math.PI / 6)),
  ), 'alloy', slider);
  const rollers = arms(6, (b) => cylZ(9.4, -7.5, 7.5).rotateY(Math.PI / 2).rotateX(0).rotateZ(b + Math.PI / 2)).map((g) => {
    const m = vario.sub(vs);
    vario.mesh(g, 'brass', m);
    return m;
  });

  const belt = a.part({
    id: 'belt', name: 'Drive belt', system: 'left', note: 'Rubber with cogs on the inside so it can bend tightly. As it wears it gets narrower and sinks into the pulleys.',
    data: [['Width, new', `${BELT_W} mm`], ['Width, worn out', `${WORN_W} mm`]], first: ['driveFace', 'clutchShoes'], pull: [0, 0, -150],
  });
  const wrap = (rf: number, rr: number): Circle[] => [at([0, 0], rf), at(PULLEY, rr)];
  const section = (y0: number, y1: number): T.Shape => {
    const half = (y: number) => BELT_W / 2 - (y + 4) * SLOPE;
    return poly([[-half(y0), y0], [half(y0), y0], [half(y1), y1], [-half(y1), y1]]);
  };
  const cog = (p: number, grip: number): Geo => merge(
    ext(section(-4, 3.4), -p / 2 - 0.5, p / 2 + 0.5), ext(section(3, 3 + grip), -p * 0.32, p * 0.32),
  ).rotateY(Math.PI / 2);
  const loop = new Loop(belt, wrap(LOW_R, LOW_R * cvt.low), 8.6, (p) => [cog(p, 5), cog(p, 5)], 'rubber', Z);

  // --- Rear pulley and clutch -----------------------------------------------------------
  const rear = (p: ReturnType<Assembly['part']>) => {
    const g = p.sub();
    g.position.set(...PULLEY, 0);
    return g;
  };
  const driven = a.part({
    id: 'drivenPulley', name: 'Driven pulley and spring', system: 'left', note: 'The spring holds this pulley shut, so it starts out large. The belt pulls it open as the front one closes.',
    data: [['Spring, free length', '143 mm']], first: ['belt'], pull: [0, 0, -120],
  });
  const dp = rear(driven);
  driven.mesh(merge(lathe([...cone(15, 63, Z + 2.6, 1), [63, Z + 22.6], [15, Z + 14]], 64), cylZ(14.5, -162, Z + 14)), 'steel', dp);
  const outer = driven.sub(dp);
  driven.mesh(merge(lathe([...cone(16, 63, 0, -1), [63, -20], [40, -13], [16, -8]], 64), cylZ(19, -24, -6)), 'steel', outer);
  const coil = driven.mesh(spring(27, 2.5, 40, 5).rotateX(-Math.PI / 2), 'clutchSpring', outer);
  coil.position.z = -13;

  const shoes = a.part({
    id: 'clutchShoes', name: 'Clutch shoes', system: 'left', note: 'Three weighted shoes on springs. Spin them fast enough and they swing out and grab the bell. No lever, no stalling at the lights.',
    data: [['Lining, new', `${cvt.lining} mm`], ['Lining, worn out', '2 mm']], first: ['clutchBell'], pull: [0, 0, -110],
  });
  const sp = rear(shoes);
  shoes.mesh(merge(ring(52, 14, -166, -162, 0.6), ...arms(3, (b) => cylZ(5, -186, -162, 44 * Math.cos(b), 44 * Math.sin(b)))), 'plate', sp);
  shoes.mesh(cylZ(16, -172, -166, 0, 0, 6), 'bolt', sp);
  const sector = (r0: number, r1: number): T.Shape => {
    const s = new T.Shape();
    s.absarc(0, 0, r1, 0, 1.72, false);
    s.absarc(0, 0, r0, 1.72, 0, true);
    s.closePath();
    return s;
  };
  const swing = arms(3, () => new T.BufferGeometry()).map((_, i) => {
    const turn = shoes.sub(sp);
    turn.rotation.z = (i * TAU) / 3 + 0.02;
    const hinge = shoes.sub(turn);
    hinge.position.set(44, 0, 0);
    const shoe = shoes.sub(hinge);
    shoe.position.set(-44, 0, 0);
    shoes.mesh(ext(sector(32, 54.6), -184, -168, 1, 24), 'alloy', shoe);
    const lining = shoes.mesh(ext(sector(54.6, 54.6 + cvt.lining), -183, -169, 0, 24), 'lining', shoe);
    return { hinge, lining };
  });
  shoes.mesh(merge(...arms(3, (b) => spring(3, 0.8, 26, 9).rotateZ(1.9).translate(38, 8, -176).rotateZ(b + 1.62))), 'clutchSpring', sp);

  const bell = a.part({ id: 'clutchBell', name: 'Clutch outer', system: 'left', note: 'The drum the shoes grab. It turns the final gears, and through them the wheel.', data: [['Inner diameter', '125 mm']], first: ['leftCover'], pull: [0, 0, -120] });
  const bs = rear(bell);
  const plate = hole(disc(0, 0, 65.5), 0, 0, 7);
  for (let i = 0; i < 6; i++) hole(plate, 40 * Math.cos((i * TAU) / 6), 40 * Math.sin((i * TAU) / 6), 9);
  bell.mesh(merge(ring(65.5, 62.5, -190, -165, 0.6), ext(plate, -192, -188.4, 0.6, 40)), 'darkSteel', bs);
  bell.mesh(merge(cylZ(14, -195, -191), cylZ(10, -203, -195, 0, 0, 6)), 'bolt', bs);

  let last = 0;
  let travel = 0;
  a.animate.push((v) => {
    const rf = frontRadius(v.ratio, cvt.low);
    const rr = rf * v.ratio;
    const close = 2 * SLOPE * (rf - LOW_R);
    df.rotation.z = vs.rotation.z = -v.crank;
    slider.position.z = Z + BELT_W - 2 * SLOPE * LOW_R - close;
    rollers.forEach((m, i) => {
      const r = 29 + close * 0.92;
      const b = (i * TAU) / 6;
      m.position.set(r * Math.cos(b), r * Math.sin(b), (slider.position.z + 10 + 0.23 * (r - 16) - 72) / 2);
    });
    loop.reshape(wrap(rf, rr), Z - SLOPE * rf + BELT_W / 2);
    travel -= (v.crank - last) * rf;
    last = v.crank;
    loop.move(travel);

    dp.rotation.z = sp.rotation.z = -v.pulley;
    outer.position.z = Z + 2.6 + 2 * SLOPE * rr - BELT_W;
    coil.scale.z = (outer.position.z - 13 + 162) / 40;
    bs.rotation.z = -v.clutch;
    const worn = (cvt.lining - v.wear) / cvt.lining;
    for (const { hinge, lining } of swing) {
      hinge.rotation.z = -0.075 * v.shoes;
      const k = (54.6 + cvt.lining * worn) / (54.6 + cvt.lining);
      lining.scale.set(k, k, 1);
    }
  });
}

/** Alternator, starter and water pump, all on the right. */
export function buildRightSide(a: Assembly): void {
  const { L } = a;
  const TEETH = a.spec.teeth;
  const line = coverLine(L);
  const cover = a.part({
    id: 'rightCover', name: 'Right cover and stator', system: 'right', note: 'The alternator coils are bolted inside it, the water pump outside.', first: ['waterPump'], pull: [0, 0, 170],
  });
  const bosses: P2[] = [[66, 30], [66, -30], [36, 64], [-14, 110], [-72, 92], [-94, 62], [-70, 24], [-60, -48], [-12, -92], [34, -66]];
  cover.mesh(merge(
    ext(cut(outline(line), outline(line, -5)), 58, 100, 1), ext(outline(line, -1), 98, 105, 2.4), ...bosses.map(([x, y]) => cylZ(6.4, 58, 106, x, y, 20)),
  ), 'cover');
  cover.mesh(lathe([[56, 104], [54, 108], [48, 110], [0, 110]]), 'coverSmooth');
  for (const [x, y] of bosses) cover.bolt([x, y, 106], [0, 0, 1], 6);
  const poles = arms(12, (b) => merge(box(18, 40, -3, 3, 74, 92), box(39, 41.5, -7, 7, 74, 92)).rotateZ(b));
  cover.mesh(merge(...poles, ring(22, 14, 74, 98)), 'darkSteel');
  cover.mesh(merge(...arms(12, (b) => box(22, 38, -4.8, 4.8, 72, 94).rotateZ(b))), 'copper');

  const rotor = a.part({
    id: 'rotor', name: 'Alternator rotor', system: 'right', note: 'Magnets whirl round the fixed coils. It is also most of the flywheel, and a single needs one. A sensor reads the teeth on its rim to tell the computer where the crank is.',
    first: ['rightCover'], pull: [0, 0, 120],
  });
  const rs = rotor.sub();
  rotor.mesh(merge(
    lathe([[11, 66], [48, 66], [50, 68], [50, 95], [45, 95], [45, 71], [17, 71], [15, 84], [11, 84]], 72),
    ...Array.from({ length: 9 }, (_, i) => box(49.6, 52, -3, 3, 70, 82).rotateZ((i * TAU) / 12)),
  ), 'forged', rs);
  rotor.mesh(ring(45, 42.6, 73, 94), 'plastic', rs);
  rotor.mesh(cylZ(9, 84, 94, 0, 0, 6), 'bolt', rs);

  const gears = a.part({
    id: 'starterGears', name: 'Starter gears and one-way clutch', system: 'right', note: 'The motor drives the crank through these. A one-way clutch lets go the moment the engine runs faster than the starter.',
    data: [['Driven gear', `${TEETH.starterDriven} teeth (estimated)`], ['Reduction', `${Math.round((TEETH.starterDriven / TEETH.starterPinion) * (TEETH.starterWheel / TEETH.starterMotor))} : 1 (estimated)`]], first: ['rotor'], pull: [0, 0, 110],
  });
  const drivenG = gears.sub();
  gears.mesh(merge(gear(TEETH.starterDriven, L.START_MODULE, 54, 60, 15, 6), ring(34, 16, 60, 65, 0.5)), 'gear', drivenG);
  const idler = gears.sub();
  idler.position.set(...L.IDLER, 0);
  gears.mesh(merge(gear(TEETH.starterWheel, 1.5, 62, 70, 5, 5), gear(TEETH.starterPinion, L.START_MODULE, 53, 62, 5), cylZ(5, 48, 96)), 'gear', idler);
  const motor = a.part({ id: 'starterMotor', name: 'Starter motor', system: 'right', note: 'Lies across the top of the crankcase.', first: ['starterGears'], pull: [-50, 160, 0] });
  const m = motor.sub();
  m.position.set(...L.MOTOR, 0);
  motor.mesh(lathe([[0, -52], [16, -52], [22, -48], [23, -42], [23, 36], [18, 42], [11, 43], [11, 52], [0, 52]], 40), 'plastic', m);
  motor.mesh(merge(ring(24, 22.6, -38, -34), ring(24, 22.6, 28, 32), cylY(3.4, 22, 34, 0, -24), box(-7, 7, 16, 26, -31, -17)), 'alloy', m);
  const pin = motor.sub(m);
  motor.mesh(merge(gear(TEETH.starterMotor, 1.5, 62, 70, 2), cylZ(4, 48, 62)), 'gear', pin);
  const pPin = meshPhase(TEETH.starterDriven, 0, TEETH.starterPinion, Math.atan2(L.IDLER[1], L.IDLER[0]));
  const pMot = meshPhase(TEETH.starterWheel, pPin, TEETH.starterMotor, Math.atan2(L.MOTOR[1] - L.IDLER[1], L.MOTOR[0] - L.IDLER[0]));
  a.animate.push((v) => {
    rs.rotation.z = -v.crank;
    const i = (v.starter * TEETH.starterDriven) / TEETH.starterPinion;
    drivenG.rotation.z = -v.starter;
    idler.rotation.z = i + pPin;
    pin.rotation.z = -(i * TEETH.starterWheel) / TEETH.starterMotor + pMot;
  });
}

export function buildCooling(a: Assembly): void {
  buildThermostat(a);
  const { ROUTES } = a.L;
  const pump = a.part({ id: 'waterPump', name: 'Water pump', system: 'cooling', note: 'On the end of the crank (estimated), so it stops when the engine does.', data: [['Coolant', '0.95 l']], first: ['bottomHose', 'jacketPipe'], pull: [0, 0, 110] });
  pump.mesh(merge(
    lathe([[36, 109], [38, 112], [37, 118], [28, 126], [24, 134], [0, 136]], 48), pipe([[20, -6, 124], [34, -10, 126], [46, -14, 128]], 10, 16, 18), pipe([[-6, 24, 120], [4, 32, 122], [16, 38, 124]], 9, 16, 18),
  ), 'cover');
  for (const b of [0.9, 2.6, 4.2, 5.6]) pump.bolt([33 * Math.cos(b), 33 * Math.sin(b), 121], [0, 0, 1], 5);
  const low = a.part({ id: 'bottomHose', name: 'Lower coolant hose', system: 'cooling', note: 'Cooled water on its way back from the radiator to the pump.', pull: [40, -60, 120] });
  low.mesh(pipe(ROUTES.hoseBottom, 10.5, 90, 18), 'hose');
  const jacket = a.part({ id: 'jacketPipe', name: 'Cylinder water hose', system: 'cooling', note: 'Feeds the water jacket round the cylinder.', pull: [30, 60, 100] });
  jacket.mesh(pipe(ROUTES.hosePump, 9.5, 60, 18), 'hose');
  const [x, y] = ROUTES.hosePump.at(-1)!;
  jacket.mesh(merge(box(x - 20, x + 20, y - 12, y + 12, 37, 44), cylZ(9, 44, 58, x, y)), 'alloy');
}

export function buildAirbox(a: Assembly): void {
  const { L } = a;
  const airbox = a.part({
    id: 'airbox', name: 'Airbox', system: 'intake', note: 'Sits over the belt case and breathes through a long rubber hose. Without it the mixture goes lean and the intake gets loud.', first: ['filter'], pull: [-60, 190, 0],
  });
  const prof: P2[] = [[-106, 104], [-104, 214], [-128, 232], [-250, 232], [-282, 204], [-276, 118], [-256, 102]];
  airbox.mesh(merge(ext(strip([...prof, prof[0]].reverse(), 4), -128, -46), ext(poly(prof, 14), -50, -44, 2)), 'plastic');
  airbox.mesh(pipe([[-250, 216, -84], [-268, 236, -84], [-296, 242, -84], [-318, 232, -84]], 17, 30, 20), 'plastic');
  const [mx, my] = L.tract(L.MOUTH - 12);
  airbox.mesh(pipe([[-100, 176, -84], [-52, 196, -66], [24, 200, -30], [84, 178, -6], [mx, my, 0]], 21, 70, 22), 'rubber');
  const filter = a.part({ id: 'filter', name: 'Air filter and lid', system: 'intake', note: 'Paper behind a plastic lid. A clogged one strangles the engine.', pull: [0, 20, -180] });
  const folds: P2[] = Array.from({ length: 33 }, (_, i) => [-268 + i * 4.7, i % 2 ? -112 : -126]);
  filter.mesh(extY(poly([...folds.map(([x, z]) => [x, -z] as P2), ...folds.map(([x, z]) => [x, -z + 1.4] as P2).reverse()]), 118, 214), 'filter');
  filter.mesh(ext(poly(prof, 14), -140, -128, 4), 'plastic');
  for (const [x, y] of [[-118, 116], [-118, 212], [-262, 200], [-264, 116]] as P2[]) filter.bolt([x, y, -140], [0, 0, -1], 5);
}
