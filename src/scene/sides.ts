import * as T from 'three';
import type { EngineSpec } from '../sim/spec';
import type { Assembly } from './assembly';
import { Chain } from './chain';
import { box, cut, cylY, cylZ, disc, ext, gear, hole, lathe, merge, meshPhase, outline, pipe, poly, ring, sprocketShape, spring, type Geo, type P2, type P3 } from './kit';

const TAU = Math.PI * 2;
/** Gasket plane of either cover, before the part is shifted to where this engine has it. */
const Z0 = 97;
const PACK_Z = 126;
/** Outer end of a CB500's clutch pack. Thicker packs push everything beyond it outwards. */
const PACK_END = 156.6;
/** Plate gaps are drawn wider than life, but the pressure plate must not reach the basket floor. */
const drawnLift = (lift: number, magnify: number) => Math.min(3.8, lift * (1 + (magnify - 1) * 0.2));

const boltRing = (o: P2[], every: number): P2[] => {
  const out: P2[] = [];
  let acc = every / 2;
  for (let i = 1; i <= o.length; i++) {
    const a = o[i - 1];
    const b = o[i % o.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = every - acc;
    while (t <= d) {
      out.push([a[0] + ((b[0] - a[0]) * t) / d, a[1] + ((b[1] - a[1]) * t) / d]);
      t += every;
    }
    acc = d - (t - every);
  }
  return out;
};

/** How much thicker than a CB500's this clutch pack is. */
export const packExtra = ({ frictionPlates, steelPlates, plateNew, steel }: NonNullable<EngineSpec['clutch']>): number =>
  PACK_Z + frictionPlates * plateNew + steelPlates * steel - PACK_END;

export function buildRight(a: Assembly): void {
  const { L } = a;
  const TEETH = a.spec.teeth;
  const CLUTCH = a.spec.clutch!;
  const PRIMARY = TEETH.primaryDrive / TEETH.primaryDriven;
  const cx = L.CLUTCH_X;
  const outside: P3 = [0, 0, L.RIGHT_DZ];
  const pack: P3 = [0, 0, L.CLUTCH_DZ];
  const posts = Array.from({ length: CLUTCH.springs }, (_, i) => (i * TAU) / CLUTCH.springs + 0.4);
  /** The pack is outermost to innermost friction, steel, friction... */
  const plateCount = CLUTCH.frictionPlates + CLUTCH.steelPlates;
  const e = packExtra(CLUTCH);
  const cover = a.part({
    id: 'rightCover', name: 'Right crankcase cover', system: 'right',
    note: 'Hides the clutch, the primary drive and the ignition pulse rotor. The clutch lever arm pivots in it.',
    data: [['Bolts', '6 mm flange'], ['Drain first', 'or the oil finds the floor']], at: outside, pull: [0, 0, 190],
  });
  const o = L.RIGHT_OUTLINE;
  const face = outline(o, -1);
  hole(face, cx, 0, L.DOME.hole);
  const bosses = boltRing(outline(o, -3).getPoints(4).map((p) => [p.x, p.y] as P2), 66);
  cover.mesh(merge(
    ext(cut(outline(o), outline(o, -5)), Z0, Z0 + 26, 1),
    ext(face, Z0 + 23, Z0 + 29, 2.4),
    ...bosses.map(([x, y]) => cylZ(6.8, Z0, Z0 + 30.5, x, y, 20)),
  ), 'cover');
  cover.mesh(merge(
    lathe(L.DOME.line, 80).translate(cx, 0, 0),
    lathe([[36, Z0 + 28], [34, Z0 + 33], [28, Z0 + 35], [0, Z0 + 35.6]]),
  ), 'coverSmooth');
  for (const [x, y] of bosses) cover.bolt([x, y, Z0 + 30.5], [0, 0, 1], 6);
  const { y: ly, z: lz } = L.LEVER;
  // Filler cap with dipstick, low on the front of the dome.
  cover.mesh(merge(cylZ(13, Z0 + 28, Z0 + 38, -36, -36, 10), cylZ(9, Z0 + 38, Z0 + 41, -36, -36)), 'plastic');
  if (L.ROUTES.clutchCable) {
    cover.mesh(merge(cylY(11, ly + 78, ly + 104, cx + 22, lz), cylY(7, ly + 104, ly + 110, cx + 22, lz)), 'cover');
    const arm = cover.sub();
    arm.position.set(cx + 22, ly, lz);
    cover.mesh(merge(cylY(4.5, 20, 122), new T.ExtrudeGeometry(poly([[-8, -8], [8, -8], [6, 46], [-6, 46]], 5), { depth: 4, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 116, 0)), 'steel', arm);
    a.animate.push((v) => (arm.rotation.y = -0.5 - v.clutchLever * 0.38));
    cover.mesh(pipe(L.ROUTES.clutchCable, 3.4, 50, 10).translate(0, 0, -L.RIGHT_DZ), 'rubber');
  }

  const pulse = a.part({ id: 'pulseRotor', name: 'Ignition pulse rotor', system: 'right', note: 'Eight points sweep past a pickup and tell the ignition box where the crank is.', first: ['rightCover'], at: outside, pull: [0, 0, 90] });
  const pr = pulse.sub();
  const star = new T.Shape();
  for (let i = 0; i < 8; i++) {
    const b = (i / 8) * TAU;
    for (const [r, d] of [[17, -0.3], [23.5, -0.12], [23.5, 0.12], [17, 0.3]] as P2[]) {
      const q: P2 = [r * Math.cos(b + d), r * Math.sin(b + d)];
      if (i === 0 && d === -0.3) star.moveTo(...q);
      else star.lineTo(...q);
    }
  }
  star.closePath();
  pulse.mesh(ext(hole(star, 0, 0, 5), 116.5, 119.5, 0.3), 'darkSteel', pr);
  pulse.mesh(merge(cylZ(11, 119.5, 121.5), cylZ(7.5, 121.5, 127, 0, 0, 6)), 'bolt', pr);
  pulse.mesh(merge(box(-9, 9, 27, 46, 112, 122), box(-20, 20, 34, 42, 108, 112)), 'plastic');

  if (!L.INTEGRAL_PRIMARY) {
    const prim = a.part({
      id: 'primaryGear', at: pack, name: 'Primary drive gear', system: 'right',
      note: `Turns the clutch basket${TEETH.balancer ? ' and the balancer' : ''}. The thin sub gear is sprung to take up backlash so it does not chatter.`,
      data: [['Teeth', `${TEETH.primaryDrive} driving ${TEETH.primaryDriven}`], ['Ratio', a.spec.primary.toFixed(3)]], first: ['pulseRotor'], pull: [0, 0, 110],
    });
    const pg = prim.sub();
    prim.mesh(gear(TEETH.primaryDrive, L.MODULE, 100, 111, 14, 6), 'gear', pg);
    prim.mesh(gear(TEETH.primaryDrive, L.MODULE, 111.6, 114.6, 16, 6), 'subGear', pg);
    a.animate.push((v) => (pg.rotation.z = -v.crank));
  }
  a.animate.push((v) => (pr.rotation.z = -v.crank));

  // --- Clutch ---------------------------------------------------------------------------
  const lifter = a.part({
    id: 'lifterPlate', name: 'Clutch springs and lifter plate', system: 'right',
    note: 'Four springs pull the inner pressure plate outwards against the pack. Pulling the lever pushes this plate in and lets the pack go.',
    data: [['Springs', `${CLUTCH.springs}`], ['Lever free play', '10 to 20 mm']], first: ['rightCover'], at: pack, pull: [0, 0, 130],
  });
  const centre = a.part({
    id: 'clutchCentre', name: 'Clutch centre', system: 'right',
    note: 'Splined to the gearbox shaft. The steel plates key into it, so it only turns when the pack is squeezed.',
    first: ['lifterPlate'], at: pack, pull: [0, 0, 150],
  });
  const plates = a.part({
    id: 'plates', name: 'Friction and steel plates', system: 'right',
    note: 'Friction plates turn with the basket, steels with the centre. Seven and six give fourteen rubbing faces.',
    data: [['Friction plates', `${CLUTCH.frictionPlates}`], ['Steel plates', `${CLUTCH.steelPlates}`], ['Wear limit', '2.6 mm (estimated)']],
    first: ['clutchCentre'], at: pack, pull: [0, 0, 130],
  });
  const pressure = a.part({
    id: 'pressurePlate', name: 'Pressure plate', system: 'right',
    note: 'Sits behind the pack on this engine, with four posts reaching out through the centre to the springs.',
    first: ['plates'], at: pack, pull: [0, 0, 110],
  });
  const basket = a.part({
    id: 'basket', name: 'Clutch basket', system: 'right',
    note: 'Always turning with the crank. The sprocket on its back drives the oil pump.',
    data: [['Gear', `${TEETH.primaryDriven} teeth`]], first: ['pressurePlate', ...(L.INTEGRAL_PRIMARY ? [] : ['primaryGear'])], at: pack, pull: [0, 0, 120],
  });
  const seat = (p: typeof basket, k = L.CLUTCH_K) => {
    const g = p.sub();
    g.position.x = cx;
    g.scale.set(k, k, 1);
    return g;
  };
  const gb = seat(basket);
  const ringGear = seat(basket, 1);
  basket.mesh(gear(TEETH.primaryDriven, L.MODULE, 100, 114.6, 24, 0), 'gear', ringGear);
  const floor = hole(disc(0, 0, 80), 0, 0, 20);
  basket.mesh(ext(floor, 114.6, 117, 0.4, 48), 'alloy', gb);
  const fingers: Geo[] = [];
  const N = 12;
  for (let i = 0; i < N; i++) {
    const b0 = ((i + 0.24) / N) * TAU;
    const b1 = ((i + 0.98) / N) * TAU;
    const s = new T.Shape();
    s.absarc(0, 0, 80, b0, b1, false);
    s.absarc(0, 0, 73.6, b1, b0, true);
    s.closePath();
    fingers.push(ext(s, 117, 162 + e, 0.7, 6));
  }
  basket.mesh(merge(...fingers), 'alloy', gb);
  for (let i = 0; i < 6; i++) {
    const b = (i / 6) * TAU;
    const sp = basket.mesh(spring(6.4, 1.9, 24, 5), 'clutchSpring', gb);
    sp.position.set(52 * Math.cos(b), 52 * Math.sin(b), 98.4);
    sp.rotation.z = b;
    sp.geometry.translate(0, -12, 0);
  }
  const back = sprocketShape(TEETH.oilPumpDrive, L.PUMP_PITCH, 18);
  basket.mesh(ext(back, 91.5, 95, 0.4), 'gear', ringGear);
  basket.mesh(ring(22, 13.2, 84, 119, 0.6), 'bearing', gb);

  const chainHost = seat(basket, 1);
  const pumpChain = new Chain(basket, [{ x: 0, y: 0, r: L.OIL_DRIVE_R }, { x: L.OIL_PUMP[0] - cx, y: L.OIL_PUMP[1], r: L.OIL_DRIVEN_R }].sort((p, q) => p.y - q.y), L.PUMP_PITCH, 6, 93.2, chainHost);

  const gp = seat(pressure);
  const pp = pressure.sub(gp);
  const post = (r: number, z0: number, z1: number): Geo[] => posts.map((b) => cylZ(r, z0, z1, 30 * Math.cos(b), 30 * Math.sin(b), 18));
  pressure.mesh(merge(ext(hole(disc(0, 0, 71), 0, 0, 20), PACK_Z - 5, PACK_Z, 0.8, 48), ...post(6.5, PACK_Z - 1, 165 + e)), 'alloy', pp);

  const fricRot = seat(plates);
  const steelRot = seat(plates);
  const fric: T.Group[] = [];
  const steel: T.Group[] = [];
  const pads: T.Shape[] = Array.from({ length: 36 }, (_, i) => {
    const b0 = ((i + 0.08) / 36) * TAU;
    const b1 = ((i + 0.86) / 36) * TAU;
    const s = new T.Shape();
    s.absarc(0, 0, 71, b0, b1, false);
    s.absarc(0, 0, 54, b1, b0, true);
    s.closePath();
    return s;
  });
  const core = new T.Shape();
  for (let i = 0; i < N; i++) {
    const c = ((i + 0.11) / N) * TAU;
    const w = 0.046;
    if (i === 0) core.moveTo(72 * Math.cos(c - w), 72 * Math.sin(c - w));
    core.lineTo(79 * Math.cos(c - w), 79 * Math.sin(c - w));
    core.lineTo(79 * Math.cos(c + w), 79 * Math.sin(c + w));
    core.absarc(0, 0, 72, c + w, c + TAU / N - w, false);
  }
  core.closePath();
  hole(core, 0, 0, 53);
  const tF = CLUTCH.plateNew;
  const tS = CLUTCH.steel;
  const coreG = ext(core, tF / 2 - 0.7, tF / 2 + 0.7, 0, 8);
  const padG = ext(pads, 0, tF, 0, 2, false);
  const steelShape = disc(0, 0, 70);
  const teeth = new T.Path();
  for (let i = 0; i < 28; i++) {
    const b = -(i / 28) * TAU;
    const pts: P2[] = [[51, 0], [51, -0.1], [47.6, -0.12], [47.6, -0.2]];
    pts.forEach(([r, d], j) => {
      const q: P2 = [r * Math.cos(b + d), r * Math.sin(b + d)];
      if (i === 0 && j === 0) teeth.moveTo(...q);
      else teeth.lineTo(...q);
    });
  }
  teeth.closePath();
  steelShape.holes.push(teeth);
  const steelG = ext(steelShape, 0, tS, 0, 40);
  let z = PACK_Z;
  const stack: { g: T.Group; z: number; i: number }[] = [];
  for (let i = 0; i < plateCount; i++) {
    const f = i % 2 === 0;
    const g = plates.sub(f ? fricRot : steelRot);
    if (f) {
      plates.mesh(coreG, 'backing', g);
      plates.mesh(padG, 'lining', g);
      fric.push(g);
    } else {
      plates.mesh(steelG, 'plate', g);
      steel.push(g);
    }
    stack.push({ g, z, i });
    z += f ? tF : tS;
  }
  const packEnd = z;

  const gc = seat(centre);
  const hub = hole(disc(0, 0, 47), 0, 0, 13.4);
  for (const b of posts) hole(hub, 30 * Math.cos(b), 30 * Math.sin(b), 12);
  const drum = new T.Shape();
  for (let i = 0; i < 28; i++) {
    const b = (i / 28) * TAU;
    ([[50.4, 0.015], [50.4, 0.085], [47.2, 0.105], [47.2, 0.215]] as P2[]).forEach(([r, d], j) => {
      const q: P2 = [r * Math.cos(b + d), r * Math.sin(b + d)];
      if (i === 0 && j === 0) drum.moveTo(...q);
      else drum.lineTo(...q);
    });
  }
  drum.closePath();
  hole(drum, 0, 0, 44);
  centre.mesh(merge(ext(drum, PACK_Z + 0.5, packEnd, 0, 4), ext(hole(disc(0, 0, 71), 0, 0, 44), packEnd, packEnd + 5, 1.2, 48), ext(hub, 141 + e, 147 + e, 0.8, 24), ring(20, 13.4, 122, 150 + e, 0.6)), 'alloy', gc);
  centre.mesh(merge(ring(18, 9, 150 + e, 152 + e), cylZ(14.5, 152 + e, 160 + e, 0, 0, 6)), 'steel', gc);

  const gl = seat(lifter);
  const lp = lifter.sub(gl);
  // Four springs sit under a cross, any other number under a round plate.
  const cross = CLUTCH.springs !== 4 ? disc(0, 0, 40) : poly([[-38, -13], [-13, -13], [-13, -38], [13, -38], [13, -13], [38, -13], [38, 13], [13, 13], [13, 38], [-13, 38], [-13, 13], [-38, 13]], 7);
  hole(cross, 0, 0, 9);
  lifter.mesh(ext(cross, 165 + e, 169.5 + e, 0.8).rotateZ(0.4), 'steel', lp);
  lifter.mesh(merge(ring(14, 7, 169 + e, 176 + e, 0.5), cylZ(5, 164 + e, 183 + e)), 'plate', lp);
  for (const b of posts) {
    lifter.mesh(merge(cylZ(5.2, 169.5 + e, 174 + e, 30 * Math.cos(b), 30 * Math.sin(b), 6), cylZ(7, 169.4 + e, 170.6 + e, 30 * Math.cos(b), 30 * Math.sin(b))), 'bolt', lp);
  }
  const springs = posts.map((b) => {
    const g = lifter.sub(gl);
    g.position.set(30 * Math.cos(b), 30 * Math.sin(b), 147.2 + e);
    lifter.mesh(spring(9, 1.5, 17.6, 4.5).rotateX(Math.PI / 2), 'clutchSpring', g);
    return g;
  });

  const phaseBasket = meshPhase(TEETH.primaryDrive, 0, TEETH.primaryDriven, Math.PI);
  a.animate.push((v) => {
    const turn = v.crank * PRIMARY;
    gb.rotation.z = ringGear.rotation.z = turn + phaseBasket;
    fricRot.rotation.z = turn + phaseBasket;
    for (const g of [steelRot, gc, gp, gl]) g.rotation.z = v.clutch;
    const d = drawnLift(v.lift, v.magnify);
    for (const s of stack) s.g.position.z = s.z - d * (1 - (s.i + 1) / (plateCount + 1));
    pp.position.z = -d;
    lp.position.z = -d;
    for (const s of springs) s.scale.z = (17.6 - d) / 17.6;
    pumpChain.move(turn * L.OIL_DRIVE_R);
  });
}

export function buildLeft(a: Assembly): void {
  const { L } = a;
  const TEETH = a.spec.teeth;
  const at: P3 = [0, 0, L.LEFT_DZ];
  const cover = a.part({
    id: 'leftCover', name: 'Left cover and stator', system: 'left',
    note: 'The alternator coils are bolted inside it. The big cap gives a socket access to the crank; the small one is the timing window.',
    data: [['Charging', '14 to 15.5 V at 5,000 rpm']], at, pull: [0, 0, -190],
  });
  const o = L.LEFT_OUTLINE;
  const face = outline(o, -1);
  hole(face, 0, 0, 70);
  const bosses = boltRing(outline(o, -3).getPoints(4).map((p) => [p.x, p.y] as P2), 58);
  cover.mesh(merge(
    ext(cut(outline(o), outline(o, -5)), -Z0 - 24, -Z0, 1),
    ext(face, -Z0 - 27, -Z0 - 21, 2.4),
    ...bosses.map(([x, y]) => cylZ(6.8, -Z0 - 28.5, -Z0, x, y, 20)),
  ), 'cover');
  cover.mesh(merge(
    lathe([[0, -166], [15, -166], [15.5, -163.5], [20, -163], [58, -162.5], [66, -160], [71.5, -153], [73.5, -140], [74.5, -126], [72, -Z0 - 22]], 72),
    cylZ(9, -164.6, -160, 0, 44),
  ), 'coverSmooth');
  cover.mesh(cylZ(5, -167.4, -165.6, 0, 0, 6), 'darkSteel');
  for (const [x, y] of bosses) cover.bolt([x, y, -Z0 - 28.5], [0, 0, -1], 6);
  const poles: Geo[] = [];
  const coils: Geo[] = [];
  for (let i = 0; i < 18; i++) {
    const b = (i / 18) * TAU;
    poles.push(box(26, 50, -3, 3, -148, -124).rotateZ(b), box(48.5, 51.5, -7, 7, -148, -124).rotateZ(b));
    coils.push(box(30, 47.5, -5.4, 5.4, -150.5, -121.5).rotateZ(b));
  }
  cover.mesh(merge(...poles, ring(30, 21, -148, -124)), 'darkSteel');
  cover.mesh(merge(...coils), 'copper');

  const rotor = a.part({
    id: 'rotor', name: 'Alternator rotor', system: 'left',
    note: 'Magnets whirl round the fixed coils. It is also the flywheel. The T mark lines up when cylinder 1 is at top dead centre.',
    first: ['leftCover'], at, pull: [0, 0, -130],
  });
  const rs = rotor.sub();
  rotor.mesh(lathe([[14, -118.5], [59, -118.5], [62, -121], [62, -153], [60.5, -155], [57, -155], [56, -153], [56, -124], [22, -123], [18, -142], [11, -142]], 72), 'forged', rs);
  rotor.mesh(merge(...Array.from({ length: 12 }, (_, i) => {
    const s = new T.Shape();
    const b0 = ((i + 0.06) / 12) * TAU;
    const b1 = ((i + 0.94) / 12) * TAU;
    s.absarc(0, 0, 56, b0, b1, false);
    s.absarc(0, 0, 53.2, b1, b0, true);
    s.closePath();
    return ext(s, -151, -126, 0, 5);
  })), 'plastic', rs);
  rotor.mesh(merge(cylZ(13, -146, -142), cylZ(9.5, -154, -146, 0, 0, 6)), 'bolt', rs);
  // Painted timing marks on the rim: T for top dead centre, F for the firing point just before it.
  rotor.mesh(box(-0.7, 0.7, 61.6, 62.5, -153, -139), 'porcelain', rs);
  rotor.mesh(box(-0.6, 0.6, 61.6, 62.5, -153, -146).rotateZ(-0.17), 'brass', rs);
  a.animate.push((v) => (rs.rotation.z = -v.crank));

  const gears = a.part({
    id: 'starterGears', name: 'Starter gears and one-way clutch', system: 'left',
    note: 'The motor drives the crank through these. A one-way clutch lets go the moment the engine runs faster than the starter.',
    data: [['Driven gear', `${TEETH.starterDriven} teeth`], ['Reduction', `${Math.round((TEETH.starterDriven / TEETH.starterPinion) * (TEETH.starterWheel / TEETH.starterMotor))} : 1 (estimated)`]], first: ['rotor'], at, pull: [0, 0, -120],
  });
  const driven = gears.sub();
  gears.mesh(gear(TEETH.starterDriven, L.START_MODULE, -114, -107.5, 20, 6), 'gear', driven);
  gears.mesh(ring(40, 20, -118, -114, 0.5), 'darkSteel', driven);
  const idler = gears.sub();
  idler.position.set(L.IDLER[0], L.IDLER[1], 0);
  gears.mesh(gear(TEETH.starterWheel, 1.5, -106, -100, 5, 5), 'gear', idler);
  gears.mesh(gear(TEETH.starterPinion, L.START_MODULE, -114, -106, 5), 'gear', idler);
  gears.mesh(cylZ(5, -120, -84, L.IDLER[0], L.IDLER[1]), 'steel');

  const motor = a.part({
    id: 'starterMotor', name: 'Starter motor', system: 'left', note: 'Lies across the top of the crankcase behind the cylinders.',
    first: ['carbs'], at, pull: [-60, 190, 0],
  });
  const m = motor.sub();
  m.position.set(L.MOTOR[0], L.MOTOR[1], 0);
  motor.mesh(lathe([[0, 46], [20, 46], [27, 43], [29, 38], [29, 24], [30, 24], [30, -60], [29, -60], [29, -74], [22, -80], [13, -81], [13, -88], [0, -88]], 40), 'plastic', m);
  motor.mesh(merge(ring(30.6, 29, 20, 24), ring(30.6, 29, -64, -60), cylY(4, 28, 40, 0, 32), box(-8, 8, 20, 32, 25, 39)), 'alloy', m);
  const pin = motor.sub(m);
  motor.mesh(merge(gear(TEETH.starterMotor, 1.5, -106, -100, 2), cylZ(4.4, -100, -80)), 'gear', pin);
  if (L.MOTOR_FEET.length) {
    for (const zz of L.MOTOR_FEET) motor.bolt([L.MOTOR[0] - 34, L.MOTOR[1] - 18, zz], [0, 1, 0], 6);
    motor.mesh(merge(...L.MOTOR_FEET.map((zz) => box(L.MOTOR[0] - 42, L.MOTOR[0] - 20, 47, 58, zz - 8, zz + 8))), 'alloy');
  }

  const dirIdler = Math.atan2(L.IDLER[1], L.IDLER[0]);
  const dirMotor = Math.atan2(L.MOTOR[1] - L.IDLER[1], L.MOTOR[0] - L.IDLER[0]);
  const pPin = meshPhase(TEETH.starterDriven, 0, TEETH.starterPinion, dirIdler);
  const pMot = meshPhase(TEETH.starterWheel, pPin, TEETH.starterMotor, dirMotor);
  a.animate.push((v) => {
    const s = v.starter;
    driven.rotation.z = -s;
    const i = (s * TEETH.starterDriven) / TEETH.starterPinion;
    idler.rotation.z = i + pPin;
    pin.rotation.z = -(i * TEETH.starterWheel) / TEETH.starterMotor + pMot;
  });
}
