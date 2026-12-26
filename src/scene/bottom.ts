import * as T from 'three';
import { DEG, type EngineSpec } from '../sim/spec';
import type { Assembly, Bank } from './assembly';
import { belt, box, cut, cylX, cylZ, disc, ext, extY, gear, hole, lathe, latheY, merge, meshPhase, outline, pipe, poly, rect, ring, sprocketShape, strip, type Geo, type P2 } from './kit';
import type { Row, Shell } from './layout';

/** Plan view (x, −z) of something that reaches x and z on a CB500. */
export const planOf = (L: Row) => (x: number, z: number, r: number): T.Shape => rect(-(x + L.GROW.x), x + L.GROW.x, -L.zR(z), -L.zL(z), r);

/** Crank web with the pin at +Y and the counterweight below. */
export function webShape({ CRANK_R, WEB_R }: Row): T.Shape {
  const k = WEB_R / 52;
  const s = new T.Shape();
  s.moveTo(-21, CRANK_R + 2);
  s.absarc(0, CRANK_R, 21, Math.PI, 0, true);
  s.bezierCurveTo(22, 14, 30, 8, 47 * k, 4);
  s.absarc(0, 0, WEB_R, 0.09, Math.PI - 0.09, true);
  s.bezierCurveTo(-30, 8, -22, 14, -21, CRANK_R + 2);
  return s;
}

function rodGeo({ ROD_L, PRESSED_CRANK }: Row): Geo {
  const outer = new T.Shape();
  outer.absarc(0, 0, 25.5, Math.PI * 0.68, Math.PI * 0.32, false);
  outer.bezierCurveTo(11, 34, 8.5, 60, 8, ROD_L - 14);
  outer.absarc(0, ROD_L, 13.5, -Math.PI * 0.32, Math.PI * 1.32, false);
  outer.bezierCurveTo(-8.5, 60, -11, 34, Math.cos(Math.PI * 0.68) * 25.5, Math.sin(Math.PI * 0.68) * 25.5);
  const holes = (s: T.Shape) => hole(hole(s, 0, 0, 18.6), 0, ROD_L, 8.6);
  const web = holes(outer);
  const flangeL = poly([[-10.5, 32], [-7.6, 32], [-5.4, ROD_L - 14], [-8.2, ROD_L - 14]], 1);
  const flangeR = poly([[7.6, 32], [10.5, 32], [8.2, ROD_L - 14], [5.4, ROD_L - 14]], 1);
  return merge(
    ext(web, -3.2, 3.2, 0.8),
    ext([flangeL, flangeR], -8, 8, 1),
    ring(25.5, 18.6, -10.5, 10.5, 1),
    ring(13.5, 8.6, -10.5, 10.5, 1, 0, ROD_L),
    ...(PRESSED_CRANK ? [] : [box(-33, -21, -13, 14, -8, 8), box(21, 33, -13, 14, -8, 8)]),
  );
}

export function buildBottom(a: Assembly): void {
  const { L, spec } = a;
  const { CRANK_R, BAL, OIL_PUMP } = L;
  const TEETH = spec.teeth;
  const mm = (m: number) => `${(m * 1000).toFixed(1)} mm`;
  // --- Castings ---------------------------------------------------------------
  const upper = a.part({
    id: 'upperCase', name: 'Cylinders and upper crankcase', system: 'bottom', vital: true,
    note: 'One casting: the bores, the water jacket and the top half of every main bearing.',
    data: [['Bore', mm(spec.bore)], ['Stroke', mm(spec.stroke)], ['Displacement', `${Math.round(spec.vSwept * spec.cylinders * 1e6)} cc`]],
    first: ['head', 'rightCover', 'leftCover', 'starterMotor', 'basket', 'rotor', 'jacketPipe'], pull: [0, 330, 0],
  });
  const saddle = (sign: 1 | -1, z0: number, z1: number, h: number, back: number): Geo => {
    const front = L.SADDLE_FRONT;
    const s = new T.Shape();
    const y = (v: number) => v * sign;
    s.moveTo(back, 0);
    s.lineTo(-20, 0);
    s.absarc(0, 0, 20, Math.PI, 0, sign > 0);
    if (TEETH.balancer) {
      s.lineTo(BAL[0] - 14, 0);
      s.absarc(BAL[0], 0, 14, Math.PI, 0, sign > 0);
    }
    s.lineTo(front, 0);
    s.lineTo(front - 10, y(h * 0.55));
    s.lineTo(TEETH.balancer ? front - 66 : front - 40, y(h));
    s.lineTo(back + 10, y(h));
    s.closePath();
    return ext(s, z0, z1, 0.6);
  };
  const flange = (sign: 1 | -1): Geo => {
    const s = poly(L.FLANGE.outer, 14);
    if (L.FLANGE.inner) cut(s, poly(L.FLANGE.inner, 8));
    return extY(s, sign > 0 ? 0.3 : -8, sign > 0 ? 8 : -0.3, 0.8);
  };
  upper.mesh(merge(
    ...L.SHELLS.map((s) => ext(strip(s.upper, 6), ...s.z, 1)),
    flange(1),
    ...L.MAINS.map(({ z, back }) => saddle(1, z - 6, z + 6, 44, back)),
  ), 'caseGrey');

  for (const { L: row } of a.banks) {
    const plan = planOf(row);
    const block = plan(64, 96, 16);
    for (const z of row.CYL_Z) hole(block, 0, -z, L.BORE_R + 3.2);
    block.holes.push(new T.Path(rect(-57, 57, -row.CHAIN_Z - 8.5, -row.CHAIN_Z + 8.5, 4).getPoints(6)));
    const fin = cut(plan(69, 101, 18), plan(62, 94, 15));
    const cyl = upper.sub();
    cyl.rotation.z = -row.TILT;
    cyl.scale.x = row.DIR;
    upper.mesh(merge(
      extY(block, row.BLOCK_Y, L.DECK, 1),
      ...Array.from({ length: L.FINS.block }, (_, i) => extY(fin, L.DECK - 76 + i * 9, L.DECK - 73.4 + i * 9, 0.6)),
    ), 'caseGrey', cyl);
    for (const z of row.CYL_Z) {
      upper.mesh(extY(hole(disc(0, -z, L.BORE_R + 3.1), 0, -z, L.BORE_R), row.BLOCK_Y - 6, L.DECK + 0.1, 0.4, 48), 'liner', cyl);
    }
  }

  const lower = a.part({
    id: 'lowerCase', name: 'Lower crankcase', system: 'bottom', vital: true,
    note: 'Closes the main bearings from below. The gearbox lives in the bay at the back.',
    first: ['oilPan', 'headers', 'rightCover', 'leftCover', 'oilFilter', 'waterPump', 'basket', 'rotor', 'sprocketCover'], pull: [0, -330, 0],
  });
  lower.mesh(merge(
    ...L.SHELLS.map((s) => ext(strip(s.lower, 6), ...s.z, 1)),
    flange(-1),
    ...L.MAINS.map(({ z, back }) => saddle(-1, z - 6, z + 6, 50, back)),
  ), 'caseGrey');
  for (const [x, z] of L.CASE_BOLTS) lower.bolt([x, -8, z], [0, -1, 0], 6);

  // Side walls carry the gasket faces. Split into rims so the shafts stay visible once a cover is off.
  const rim = (o: typeof L.RIGHT_OUTLINE) => cut(outline(o), outline(o, -7));
  upper.mesh(ext(rim(L.RIGHT_OUTLINE), ...L.RIGHT_RIM, 0.8), 'caseGrey');
  upper.mesh(ext(rim(L.LEFT_OUTLINE), ...L.LEFT_RIM, 0.8), 'caseGrey');
  const wall = (w: Shell & { holes: P2[] }, s: 1 | -1): Geo => {
    const seam = w.holes.flatMap(([x, r]) =>
      Array.from({ length: 13 }, (_, i): P2 => [x + r * Math.cos((i * Math.PI) / 12), s * (0.4 + r * Math.sin((i * Math.PI) / 12))]));
    return ext(poly([...(s > 0 ? w.upper : w.lower), ...(s > 0 ? seam.reverse() : seam)]), ...w.z);
  };
  upper.mesh(merge(...L.WALLS.map((w) => wall(w, 1))), 'caseGrey');
  lower.mesh(merge(...L.WALLS.map((w) => wall(w, -1))), 'caseGrey');
  // Boss round the shaft that carries the front sprocket.
  const { c, z: [wallL] } = L.GEARBOX!;
  for (const [half, from] of [[upper, 0], [lower, Math.PI]] as const) {
    const s = new T.Shape();
    s.absarc(L.CLUTCH_X - c, 0, 31, from + 0.01, from + Math.PI - 0.01, false);
    s.absarc(L.CLUTCH_X - c, 0, 24, from + Math.PI - 0.01, from + 0.01, true);
    s.closePath();
    half.mesh(ext(s, L.SHELLS[0].z[0] - 6, wallL, 0.8), 'caseGrey');
  }
  const plate = L.RIGHT_PLATE;
  let plateR = outline(L.RIGHT_OUTLINE, -6);
  if ('front' in plate) {
    const behind = (grow: number) => belt(L.RIGHT_OUTLINE.map((c) => ({ ...c, r: c.r + grow })), 0.09).filter(([x]) => x < plate.front);
    plateR = poly(behind(-6));
    upper.mesh(ext(strip(behind(0), 7), plate.z[0], L.RIGHT_RIM[0]), 'caseGrey');
  } else hole(plateR, 0, 0, plate.crankHole);
  hole(hole(plateR, L.CLUTCH_X, 0, 22), OIL_PUMP[0], OIL_PUMP[1], 12);
  if (TEETH.balancer) hole(plateR, BAL[0], 0, 17);
  upper.mesh(ext(plateR, ...plate.z, 0.4), 'caseGrey');
  upper.mesh(ext(hole(hole(outline(L.LEFT_OUTLINE, -6), 0, 0, 24), L.MOTOR[0], L.MOTOR[1], 13), ...L.LEFT_PLATE, 0.4), 'caseGrey');

  const pan = a.part({
    id: 'oilPan', name: 'Oil pan', system: 'bottom',
    note: 'Holds the oil the strainer drinks from.', data: [['Capacity', '3.1 l'], ['Oil', '10W-40'], ['Drain bolt', '29 Nm']],
    first: ['headers'], pull: [0, -170, 0],
  });
  const { line, z: [pz0, pz1], y: py } = L.PAN;
  const deep = Math.min(...line.map((p) => p[1]));
  pan.mesh(merge(
    ext(strip(line, 4), pz0, pz1, 1),
    ext(poly(line), pz0, pz0 + 5), ext(poly(line), pz1 - 5, pz1),
    ...L.PAN.ribs.map((x) => box(x - 1.5, x + 1.5, deep - 4, deep + 4, pz0 + 10, pz1 - 10)),
  ), 'caseGrey');
  pan.mesh(extY(cut(poly(L.PAN.plate.outer, 10), poly(L.PAN.plate.inner, 6)), py - 6, py - 0.4, 0.8), 'caseGrey');
  for (const [x, z] of L.PAN.bolts) pan.bolt([x, py - 6, z], [0, -1, 0], 6);
  pan.bolt(L.PAN.drain, [0, -1, 0], 12);

  const strainer = a.part({
    id: 'strainer', name: 'Oil strainer', system: 'bottom', note: 'Coarse mesh over the pump inlet, sitting low in the pan.',
    first: ['oilPan'], pull: [0, -120, 0],
  });
  strainer.mesh(latheY([[0, -143], [30, -143], [32, -140], [30, -134], [14, -128], [11, -120], [11, -100], [8, -100], [8, -128], [0, -130]]).translate(...L.STRAINER), 'darkSteel');

  const filter = a.part({
    id: 'oilFilter', name: 'Oil filter', system: 'bottom', note: 'Spin-on cartridge between the two header pipes.',
    data: [['Torque', '10 Nm']], first: ['headers'], pull: [150, -70, 0],
  });
  const can = filter.sub();
  can.position.set(...L.FILTER, L.FILTER_Z ?? 0);
  can.rotation.z = -0.5;
  filter.mesh(merge(cylX(33, 6, 62), lathe([[33, 0], [32, 5], [27, 9], [0, 9]]).rotateY(Math.PI / 2).translate(61, 0, 0), cylX(29, 0, 8)), 'oilFilter', can);
  filter.mesh(cylX(11, 68, 76, 0, 0, 6), 'bolt', can);

  // --- Crankshaft ---------------------------------------------------------------
  const { bank: first } = a.seat(0);
  const crank = a.part({
    id: 'crank', name: 'Crankshaft', system: 'bottom', vital: true,
    note: 'Pins at 180°, so one piston rises as the other falls. Each web carries half the balance weight; the balancer shaft does the rest.',
    data: [['Crank angle', '180°'], ['Main bearings', '4, plain'], ['Firing gaps', '180° and 540°']],
    first: ['upperCase', 'pistons', ...(L.INTEGRAL_PRIMARY ? [] : ['primaryGear'])], pull: [0, 200, 0],
  }, null, first.leaned);
  const spin = crank.sub();
  const webs: Geo[] = [];
  const pins = crankPins(L, spec);
  pins.forEach(({ from, to, angle }, i) => {
    const w = webShape(L);
    const throwOf = [ext(w, from - 27, from - 13, 1.2), cylZ(18.4, from - 14, to + 14, 0, CRANK_R)];
    // An integral primary gear takes the place of the last web.
    if (!L.INTEGRAL_PRIMARY || i < pins.length - 1) throwOf.push(ext(w, to + 13, to + 27, 1.2));
    webs.push(...throwOf.map((g) => g.rotateZ(angle * DEG)));
  });
  const [left, right] = [L.JOURNALS[0][0], L.JOURNALS.at(-1)![1]];
  crank.mesh(merge(...webs, ...L.JOURNALS.map(([z0, z1]) => cylZ(19, z0, z1)), cylZ(15, right - 1, 122 + L.RIGHT_DZ), cylZ(15, -118 + L.LEFT_DZ, left + 1), lathe([[15, -118], [11, -156], [0, -156]]).translate(0, 0, L.LEFT_DZ)), 'forged', spin);
  for (const { CHAIN_Z: z } of L.ROWS) crank.mesh(ext(sprocketShape(TEETH.crankSprocket, L.CAM_PITCH, 12), z - 3, z + 3, 0.4), 'gear', spin);
  // The crank hangs in the leaned-over cylinder frame, the clutch it meshes with does not.
  if (L.INTEGRAL_PRIMARY) crank.mesh(gear(TEETH.primaryDrive, L.MODULE, 100 + L.CLUTCH_DZ, 114 + L.CLUTCH_DZ, 12).rotateZ(first.L.TILT), 'gear', spin);
  a.animate.push((v) => (spin.rotation.z = -v.crank));

  const mains = a.part({
    id: 'mains', name: 'Main bearing shells', system: 'bottom', note: 'Plain shells running on a film of pressurised oil.',
    first: ['lowerCase'], pull: [0, -90, 0], vital: true,
  });
  mains.mesh(merge(...L.MAINS.map(({ z }) => ring(20, 19.1, z - 7, z + 7))), 'bearing');

  if (TEETH.balancer) buildBalancer(a, TEETH.balancer);

  for (const b of a.banks) buildPistons(b);

  // --- Oil pump --------------------------------------------------------------------
  const pump = a.part({
    id: 'oilPump', at: [0, 0, L.CLUTCH_DZ], name: 'Oil pump', system: 'bottom', note: 'Chain-driven from the back of the clutch basket. The same shaft carries on through the case to turn the water pump.',
    data: [['Pressure', '2.4 bar at 2,000 rpm'], ['Drive', '21-tooth sprocket, 48-link chain']], first: ['basket', 'oilPan'], pull: [0, -140, 60],
  });
  const ps = pump.sub();
  ps.position.set(OIL_PUMP[0], OIL_PUMP[1], 0);
  pump.mesh(merge(ext(poly([[-24, -20], [24, -20], [27, 6], [14, 25], [-14, 25], [-27, 6]], 7), 36, 74, 2), cylZ(12, 74, 80)), 'alloy', ps);
  const pumpSpin = pump.sub(ps);
  const spr = sprocketShape(TEETH.oilPumpDriven, L.PUMP_PITCH, 6);
  for (let i = 0; i < 6; i++) hole(spr, 13 * Math.cos((i * Math.PI) / 3), 13 * Math.sin((i * Math.PI) / 3), 3);
  pump.mesh(ext(spr, 91.5, 95, 0.4), 'gear', pumpSpin);
  pump.mesh(merge(cylZ(6, -96 - L.CLUTCH_DZ, 97), cylZ(7, 95, 100, 0, 0, 6)), 'steel', pumpSpin);
  a.animate.push((v) => {
    pumpSpin.rotation.z = (v.crank * TEETH.primaryDrive * TEETH.oilPumpDrive) / (TEETH.primaryDriven * TEETH.oilPumpDriven);
  });

  // Oil gallery pipe, visible once the pan is off.
  pump.mesh(pipe(L.GALLERY, 5, 40, 10).translate(0, 0, -L.CLUTCH_DZ), 'steel');
}

/** Crank pins, left to right: rods side by side on one pin share it. Angles are measured from cylinder 1 at the top. */
export function crankPins({ CYL_Z }: Row, { fireAt, lean }: EngineSpec): { from: number; to: number; angle: number }[] {
  const pins: { from: number; to: number; angle: number }[] = [];
  CYL_Z.forEach((z, c) => {
    const angle = fireAt[c] - (lean[c] - lean[0]);
    const last = pins.at(-1);
    if (last && (angle - last.angle) % 360 === 0 && z - last.to < 27) last.to = z;
    else pins.push({ from: z, to: z, angle });
  });
  return pins;
}

/** The pistons and rods of one row. */
export function buildPistons(b: Bank): void {
  const { a, L } = b;
  const { spec } = a;
  const { CYL, CYL_Z, CRANK_R, ROD_L, DIR } = L;
  const pistons = b.part({
    id: 'pistons', name: 'Pistons and connecting rods', system: 'bottom', vital: true,
    note: 'Flat crowns with four valve pockets. If a valve is late getting out of the way, this is what it meets.',
    data: [['Piston', `${spec.bore * 1000} mm, 3 rings`], ['Compression', `${spec.compression}:1`]], first: ['upperCase'], pull: [0, 260, 0],
  }, 'upper');
  const rodG = rodGeo(L);
  const R = L.BORE_R - 0.15;
  const H = L.CROWN_H;
  /** Height of a ring land measured on a 28 mm crown. */
  const y = (v: number) => H - 28 + v;
  const crownG = latheY([[0, H - 6], [R - 5, H - 6], [R - 5, 2], [R - 0.2, 2], [R, 4], [R, y(7.5)], [R - 2.6, y(7.6)], [R - 2.6, y(10)], [R, y(10.1)], [R, y(13.4)], [R - 2.6, y(13.5)], [R - 2.6, y(14.9)], [R, y(15)], [R, y(18.6)], [R - 2.6, y(18.7)], [R - 2.6, y(20)], [R, y(20.1)], [R, H - 0.8], [R - 0.8, H]], 64);
  const topG = latheY([[R - 0.8, H], [0, H]], 64);
  const skirt = [-1, 1].map((s) =>
    new T.CylinderGeometry(R, R - 0.1, 30, 28, 1, true, (s > 0 ? Math.PI / 2 : -Math.PI / 2) - 0.85, 1.7).translate(0, -11, 0));
  const skirtIn = [-1, 1].map((s) => {
    const g = new T.CylinderGeometry(R - 3, R - 3, 30, 28, 1, true, (s > 0 ? Math.PI / 2 : -Math.PI / 2) - 0.85, 1.7).translate(0, -11, 0);
    g.index!.array.reverse();
    g.attributes.normal.array.forEach((_, i, n) => ((n as Float32Array)[i] *= -1));
    return g;
  });
  const boss = merge(cylZ(12.5, 13, R - 5.35), cylZ(12.5, 5.35 - R, -13));
  const ringsG = merge(...[y(8.8), y(14.2), y(19.3)].map((h, i) => latheY([[R - 2.6, h - (i ? 0.55 : 1)], [R + 0.12, h - (i ? 0.55 : 1)], [R + 0.12, h + (i ? 0.55 : 1)], [R - 2.6, h + (i ? 0.55 : 1)]], 64)));
  const moving = CYL_Z.map((z, i) => {
    const p = pistons.sub();
    pistons.mesh(merge(crownG, ...skirt, ...skirtIn, boss), 'piston', p);
    pistons.mesh(topG, 'pistonCrown', p);
    const pocket = (x: number, dz: number, r: number) => [dz, -dz].map((zz) => extY(disc(x, -zz, r), H, H + 0.12));
    const pockets = [...pocket(-L.SEAT.x, L.VALVE_DZ.in, spec.valves.in.dia * 500 - 0.4), ...pocket(L.SEAT.x, L.VALVE_DZ.ex, spec.valves.ex.dia * 500 - 0.2)];
    pistons.mesh(merge(...pockets), 'forged', p);
    pistons.mesh(ringsG, 'darkSteel', p);
    pistons.mesh(cylZ(8.5, 6.35 - R, R - 6.35), 'steel', p);
    p.position.z = z;
    const r = pistons.sub();
    pistons.mesh(rodG, 'forged', r);
    if (!L.PRESSED_CRANK) for (const x of [-27, 27]) pistons.mesh(merge(box(x - 5, x + 5, -19, -13, -5, 5), new T.CylinderGeometry(4, 4, 34, 12).translate(x, 0, 0)), 'bolt', r);
    r.position.z = z;
    return { p, r, at: spec.fireAt[CYL[i]] * DEG };
  });

  a.animate.push((v) => {
    for (const { p, r, at } of moving) {
      const t = v.crank - at;
      const px = DIR * CRANK_R * Math.sin(t);
      const py = CRANK_R * Math.cos(t);
      const y = py + Math.sqrt(ROD_L * ROD_L - px * px);
      p.position.y = y;
      r.position.x = px;
      r.position.y = py;
      r.rotation.z = Math.atan2(px, y - py);
    }
  });
}

function buildBalancer(a: Assembly, teeth: number): void {
  const { L } = a;
  const { BAL } = L;
  const TEETH = a.spec.teeth;
  const balancer = a.part({
    id: 'balancer', name: 'Balancer shaft', system: 'bottom',
    note: 'Turns backwards at crank speed. Two opposed weights cancel the rocking couple a 180° twin makes. Set it a few teeth out and the bike will tell you.',
    data: [['Speed', '1:1, reversed'], ['Gear', `${teeth} teeth, with an anti-rattle sub gear`]],
    first: ['lowerCase', 'rightCover'], pull: [190, 0, 0],
  });
  const bs = balancer.sub();
  bs.position.set(BAL[0], BAL[1], 0);
  const lump = (z0: number, z1: number, flip: boolean): Geo => {
    const s = new T.Shape();
    s.moveTo(13, 4);
    s.absarc(0, 0, 13.5, 0.3, Math.PI - 0.3, false);
    s.lineTo(-29, -4);
    s.absarc(0, 0, 30.5, Math.PI + 0.13, -0.13, false);
    s.closePath();
    const g = ext(s, z0, z1, 1.4);
    return flip ? g.rotateZ(Math.PI) : g;
  };
  balancer.mesh(merge(cylZ(12, -92, 99), cylZ(13.4, -88, -74), cylZ(13.4, 74, 88), lump(-68, -34, false), lump(34, 68, true)), 'forged', bs);
  const balGear = balancer.sub(bs);
  balancer.mesh(gear(teeth, L.MODULE, 100, 111, 14, 6), 'gear', balGear);
  balancer.mesh(gear(teeth, L.MODULE, 111.6, 114.6, 16, 6), 'subGear', balGear);
  balancer.mesh(merge(cylZ(15, 114.6, 124, 0, 0, 6), cylZ(17, 113, 116)), 'darkSteel', bs);
  const phase = meshPhase(TEETH.primaryDrive, 0, teeth, 0);
  a.animate.push((v) => {
    bs.rotation.z = v.crank - L.TILT + v.balancerSlip;
    balGear.rotation.z = L.TILT - v.balancerSlip + phase;
  });
}
