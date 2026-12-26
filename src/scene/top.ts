import * as T from 'three';
import type { Cams } from '../sim/cam';
import { DEG, type Side } from '../sim/spec';
import type { Assembly, Bank } from './assembly';
import { planOf } from './bottom';
import { Chain } from './chain';
import { box, curve, cut, cylY, cylZ, disc, ext, extY, hole, latheY, merge, pipe, poly, rect, ring, spring, sprocketShape, strip, type Geo, type P2, type P3 } from './kit';
import { HEAD_DECK } from './layout';

const SIDES: Side[] = ['in', 'ex'];
const sx = (side: Side) => (side === 'in' ? -1 : 1);

/** Lobe outline from the lift table: the envelope a flat follower actually rides on. Nose along +X. */
function lobeShape(cams: Cams, side: Side): T.Shape {
  const { dh: slope } = cams[side];
  const { baseR } = cams.valves[side];
  const s = new T.Shape();
  const n = 220;
  for (let i = 0; i < n; i++) {
    const deg = -180 + (360 * i) / n;
    const a = deg * DEG;
    const h = cams.lift(side, deg);
    const j = Math.min(slope.length - 1, Math.round((Math.abs(deg) / 90) * 1800));
    const dh = Math.abs(deg) < 90 ? -Math.sign(deg) * slope[j] : 0;
    const r = baseR + h;
    const x = r * Math.cos(a) - dh * Math.sin(a);
    const y = r * Math.sin(a) + dh * Math.cos(a);
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  s.closePath();
  return s;
}

/** Everything from the head gasket up, once per row of cylinders. */
export function buildTop(a: Assembly): void {
  for (const b of a.banks) buildHead(b);
}

/** Drawn in the head frame. */
function buildHead(b: Bank): void {
  const { a, L } = b;
  const { spec, cams: lift } = a;
  const { CYL, DIR, CYL_Z, SEAT, VALVE_TILT, CAM_X, CAM_Y, CHAIN_Z, zL, zR } = L;
  const { teeth: TEETH, valves: VALVES, fireAt, lash } = spec;
  const plan = planOf(L);
  /** Half-depth of the head where a CB500's is `x`. */
  const wide = (x: number) => x + L.GROW.x;
  const cover = b.part({
    id: 'headCover', name: 'Cylinder head cover', system: 'top',
    note: 'Four rubber-mounted bolts and it lifts off. A real one makes you pull the plug caps first; here they stay on, so you can watch the cams with the engine running.',
    pull: [0, 190, 0],
  });
  const hump = (x0: number): P2[] =>
    Array.from({ length: 9 }, (_, i) => {
      const t = Math.PI * (0.02 + (0.76 * i) / 8);
      return [x0 + 41 * Math.cos(t), CAM_Y + 0.5 + 41 * Math.sin(t)] as P2;
    });
  const right = hump(CAM_X);
  const left = hump(CAM_X).map(([x, y]) => [-x, y] as P2).reverse();
  const prof: P2[] = [[wide(82), L.HEAD_TOP + 5], ...right, [8, 304], [-8, 304], ...left, [-wide(82), L.HEAD_TOP + 5]];
  // The chain run is a straight tangent between the sprockets, so the valley has to be bridged over it.
  const w = Math.max(0, L.SEAT_X - 16);
  const roof = () => poly([[w + 44, 306], [w + 40, 323], [-w - 40, 323], [-w - 44, 306]], 9);
  const tunnel = cut(roof(), poly([[w + 38, 307.5], [w + 35, 319.5], [-w - 35, 319.5], [-w - 38, 307.5]], 5));
  const lid = cut(plan(84, 101, 18), plan(73, 90, 12));
  const endWall = poly([...prof, [-wide(82), L.HEAD_TOP + 2], [wide(82), L.HEAD_TOP + 2]], 2);
  cover.mesh(merge(
    ext(strip(prof, 4), zL(95), zR(95), 1.2),
    ext(endWall, zL(95), zL(91), 1), ext(endWall, zR(91), zR(95), 1),
    ext(tunnel, CHAIN_Z - 15, CHAIN_Z + 15, 2),
    ext(roof(), CHAIN_Z - 14, CHAIN_Z - 11), ext(roof(), CHAIN_Z + 11, CHAIN_Z + 14),
    extY(lid, L.HEAD_TOP + 1.6, L.HEAD_TOP + 8, 1),
  ), 'rocker');
  for (const z of CYL_Z) cover.mesh(extY(hole(disc(0, -z, 20), 0, -z, 15.6), 276, 311, 1.4), 'rocker');
  for (const [x, z] of L.COVER_BOLTS) {
    cover.mesh(cylY(10, 300, 325, x, z), 'rocker');
    cover.bolt([x, 325, z], [0, 1, 0], 7);
  }
  // Carburettors stood up over a valley leave no room for it on their side.
  const away = L.CARB_AXIS < -0.5 ? 1 : -1;
  const breather = cover.mesh(pipe([[away * 30, 300, 0], [away * 44, 326, 0], [away * 78, 334, 0]], 7), 'rubber');
  breather.castShadow = false;

  const gasket = b.part({ id: 'coverGasket', name: 'Head cover gasket', system: 'top', note: 'Moulded rubber. Weeps oil when it hardens with age.', first: ['headCover'], pull: [0, 120, 0] });
  gasket.mesh(extY(cut(plan(83, 100, 18), plan(76, 93, 13)), L.HEAD_TOP, L.HEAD_TOP + 1.5), 'rubber');

  // --- Head casting ---------------------------------------------------------------
  const head = b.part({
    id: 'head', name: 'Cylinder head', system: 'top', vital: true,
    note: 'Four valves per cylinder around a central plug. Make it glassy to watch the ports breathe.',
    data: [['Valves', `${CYL_Z.length * 4}`], ['Included angle', '30° (estimated)']],
    first: ['camshafts', 'headers', 'boots', 'tensioner', 'thermostat', 'plugs', 'coverGasket'], pull: [0, 260, 0],
  });
  const slab = plan(72, 97, 16);
  slab.holes.push(new T.Path(rect(-wide(66), wide(66), -CHAIN_Z - 8.5, -CHAIN_Z + 8.5, 5).getPoints(6)));
  for (const z of CYL_Z) hole(slab, 0, -z, 9);
  const wall = cut(plan(82, 98, 17), plan(75, 91, 12));
  const fin = cut(plan(78, 102, 18), plan(70, 95, 15));
  head.mesh(merge(
    extY(slab, L.HEAD_BASE, 216, 1),
    extY(wall, 214, L.HEAD_TOP, 1),
    ...Array.from({ length: L.FINS.head }, (_, i) => extY(fin, 178 + i * 9, 180.6 + i * 9, 0.6)),
  ), 'headGrey');
  const guide = (side: Side) => {
    const r = VALVES[side].bucketR;
    return latheY([[r + 0.3, 52], [r + 4, 52], [r + 4, 74], [r + 0.3, 74], [r + 0.3, 52]], 32);
  };
  const onAxis = (g: Geo, side: Side, z: number): Geo =>
    g.clone().rotateZ(-sx(side) * VALVE_TILT).translate(sx(side) * SEAT.x, SEAT.y, z);
  const guides: Geo[] = [];
  const saddles: Geo[] = [];
  for (const cz of CYL_Z) {
    for (const side of SIDES) {
      for (const k of [-1, 1]) guides.push(onAxis(guide(side), side, cz + k * L.VALVE_DZ[side]));
      const s = new T.Shape();
      s.moveTo(-24, 212);
      s.lineTo(24, 212);
      s.lineTo(22, CAM_Y);
      s.lineTo(12.2, CAM_Y);
      s.absarc(0, CAM_Y, 12.2, 0, Math.PI, true);
      s.lineTo(-22, CAM_Y);
      s.closePath();
      saddles.push(ext(s, cz - 8, cz + 8, 0.8).translate(sx(side) * CAM_X, 0, 0));
    }
  }
  head.mesh(merge(...guides, ...saddles, ...CYL_Z.map((z) => extY(hole(disc(0, -z, 14), 0, -z, 11.5), 214, 276, 0.6))), 'headGrey');

  const ports: Geo[] = [];
  const stubs: Geo[] = [];
  for (const cz of CYL_Z) {
    for (const side of SIDES) {
      const s = sx(side);
      for (const k of [-1, 1]) {
        ports.push(pipe([[s * SEAT.x, SEAT.y + 2, cz + k * L.VALVE_DZ[side]], [s * 24, SEAT.y + 17, cz + k * 12], [s * 44, side === 'in' ? 205 : 198, cz + k * 5], [s * wide(70), side === 'in' ? 208 : 192, cz]], side === 'in' ? 12 * L.CARB_K : 10.5, 26, 14));
      }
      const g = side === 'in'
        ? merge(ring(23, 17, 0, 14, 1), ring(26, 17, 0, 3, 0.6)).scale(L.CARB_K, L.CARB_K, 1).rotateY(-Math.PI / 2).rotateZ(L.CARB_AXIS).translate(-wide(70), 208, cz)
        : merge(ext(hole(poly([[-31, -9], [31, -9], [31, 9], [-31, 9]], 8), 0, 0, 16), 0, 7, 1), ring(21, 16, 0, 9, 1)).rotateY(Math.PI / 2).rotateZ(-0.35).translate(wide(70), 191, cz);
      stubs.push(g);
    }
  }
  head.mesh(merge(...ports), 'headGrey');
  head.mesh(merge(...stubs), 'headGrey');
  for (const [x, z] of L.HEAD_BOLTS) head.bolt([x, 217, z], [0, 1, 0], 9);

  const hg = b.part({ id: 'headGasket', name: 'Head gasket', system: 'top', note: 'Multi-layer steel. Seals 80 bar of combustion from the coolant next door.', first: ['head'], pull: [0, 180, 0], vital: true });
  const gs = plan(66, 97, 16);
  for (const z of CYL_Z) {
    hole(gs, 0, -z, L.BORE_R + 0.4);
    for (let i = 0; i < 10; i++) {
      const dz = (L.BORE_R + 5.5) * Math.sin((i * Math.PI) / 5 + 0.3);
      // Bores this close together leave no room for coolant between them.
      if (CYL_Z.some((o) => o !== z && Math.abs(o - z + dz) < L.BORE_R + 4)) continue;
      hole(gs, (L.BORE_R + 10.5) * Math.cos((i * Math.PI) / 5 + 0.3), -z + dz, 2.4);
    }
  }
  gs.holes.push(new T.Path(rect(-wide(58), wide(58), -CHAIN_Z - 7, -CHAIN_Z + 7, 3).getPoints(6)));
  hg.mesh(extY(gs, HEAD_DECK, L.HEAD_BASE), 'gasket');

  // --- Valves ------------------------------------------------------------------------
  const valves = b.part({
    id: 'valves', inside: 'head', name: 'Valves, springs and shims', system: 'top', vital: true,
    note: 'Bucket followers with a shim underneath. Clearance is the gap between cam and bucket with the lobe pointing away.',
    data: [['Intake clearance', `${lash.in.nominal} ± ${lash.in.tol} mm, cold`], ['Exhaust clearance', `${lash.ex.nominal} ± ${lash.ex.tol} mm, cold`], ['Shims', `${spec.shimStep} mm steps`]],
    first: ['head'], pull: [0, 220, 0],
  });
  const items: { side: Side; c: number; k: 0 | 1; stem: T.Group; bucket: T.Group; spring: T.Mesh }[] = [];
  /** On a VTEC engine the pair that rests sits corner to corner across the chamber. */
  const place = (side: Side, k: 0 | 1) => (k ? 1 : -1) * (spec.vtec && side === 'ex' ? -1 : 1) * L.VALVE_DZ[side];
  for (const [i, c] of CYL.entries()) {
    for (const side of SIDES) {
      const r = VALVES[side].bucketR;
      const springG = spring(r - 3.8, 1.7, 40, 6.5);
      const rHead = (VALVES[side].dia * 1000) / 2;
      const valveG = latheY([[0, -1.6], [rHead - 0.8, -1.6], [rHead, -0.6], [rHead, 0.2], [rHead - 1.6, 1.8], [7, 5.2], [3.6, 11], [2.4, 18], [2.4, 84], [0, 85]]);
      const seatG = latheY([[rHead - 1.8, 1.8], [rHead + 1.8, 1.8], [rHead + 1.8, -3], [rHead, -3], [rHead, 0]]);
      for (const k of [0, 1] as const) {
        const g = valves.sub();
        g.position.set(sx(side) * SEAT.x, SEAT.y, CYL_Z[i] + place(side, k));
        g.rotation.z = -sx(side) * VALVE_TILT;
        valves.mesh(seatG, 'bearing', g);
        const stem = valves.sub(g);
        valves.mesh(valveG, side === 'in' ? 'steel' : 'forged', stem);
        valves.mesh(latheY([[3, 79], [r - 1.6, 79], [r - 1.6, 76.4], [8, 76], [7, 72], [3, 72]], 28), 'darkSteel', stem);
        valves.mesh(cylY(4.8, 85, 87.4), 'brass', stem);
        const bucket = valves.sub(g);
        valves.mesh(latheY([[r - 1.4, 69], [r - 0.1, 69], [r - 0.1, L.S_BUCKET_TOP - 0.7], [r - 0.8, L.S_BUCKET_TOP], [0, L.S_BUCKET_TOP]], 40), 'plate', bucket);
        const sp = valves.mesh(springG, 'spring', g);
        sp.position.y = 36;
        items.push({ side, c, k, stem, bucket, spring: sp });
      }
    }
  }
  a.animate.push((v) => {
    for (const it of items) {
      const gap = Math.max(0, v.lash(it.c, it.side, it.k)) * v.magnify;
      const held = Math.max(0, -v.lash(it.c, it.side, it.k)) * v.magnify;
      const cyc = v.theta - fireAt[it.c];
      const open = Math.max(held, lift.lift(it.side, lift.angle(it.side, cyc)) - gap);
      // With the gap magnified the bucket rests lower so the daylight under the cam shows.
      it.bucket.position.y = -gap - Math.max(0, open);
      // Without oil pressure behind its pin a VTEC bucket slides over the stem and leaves the valve shut.
      it.stem.position.y = it.k && !v.allValves ? 0 : it.bucket.position.y;
      it.spring.scale.y = (40 + it.stem.position.y) / 40;
    }
  });

  // --- Camshafts -----------------------------------------------------------------------
  const cams = b.part({
    id: 'camshafts', name: 'Camshafts', system: 'top', vital: true,
    note: 'Intake at the back, exhaust at the front, both at half crank speed from a chain up the middle.',
    data: [['Intake lift', `${VALVES.in.lift} mm (estimated)`], ['Exhaust lift', `${VALVES.ex.lift} mm (estimated)`]],
    first: ['camCaps', 'camChain'], pull: [0, 110, 0],
  });
  const spr = sprocketShape(TEETH.camSprocket, L.CAM_PITCH, 12);
  for (let i = 0; i < 5; i++) hole(spr, 21 * Math.cos((i * TAU5)), 21 * Math.sin(i * TAU5), 5);
  const shafts = SIDES.map((side) => {
    const g = cams.sub();
    g.position.set(sx(side) * CAM_X, CAM_Y, 0);
    const lobe = lobeShape(lift, side);
    // Angle from the cam centre down the valve axis to the bucket.
    const contact = Math.atan2(-Math.cos(VALVE_TILT), -sx(side) * Math.sin(VALVE_TILT));
    const lobes = CYL_Z.flatMap((cz, i) => {
      const nose = contact + ((DIR * (fireAt[CYL[i]] + VALVES[side].centre)) / 2) * DEG;
      return [-1, 1].map((k) => ext(lobe, cz + k * L.VALVE_DZ[side] - L.LOBE_W, cz + k * L.VALVE_DZ[side] + L.LOBE_W, 0.5).rotateZ(nose));
    });
    cams.mesh(merge(...lobes, cylZ(9.5, zL(90), zR(90)), ...CYL_Z.map((z) => cylZ(12, z - 8.5, z + 8.5)), cylZ(14, CHAIN_Z - 11, CHAIN_Z + 11)), 'gear', g);
    cams.mesh(ext(spr, CHAIN_Z - 3, CHAIN_Z + 3, 0.4), 'gear', g);
    return g;
  });
  a.animate.push((v) => shafts.forEach((g) => (g.rotation.z = (-DIR * v.crank) / 2)));

  const caps = b.part({ id: 'camCaps', name: 'Camshaft holders', system: 'top', note: 'Undo them evenly, in a criss-cross: valve springs are pushing from below.', data: [['Torque', '12 Nm']], first: ['coverGasket'], pull: [0, 130, 0], vital: true });
  for (const cz of CYL_Z) {
    for (const side of SIDES) {
      const x0 = sx(side) * CAM_X;
      const s = new T.Shape();
      s.moveTo(-22, CAM_Y + 0.3);
      s.lineTo(-12.3, CAM_Y + 0.3);
      s.absarc(0, CAM_Y, 12.3, Math.PI, 0, true);
      s.lineTo(22, CAM_Y + 0.3);
      s.lineTo(22, CAM_Y + 9);
      s.bezierCurveTo(14, CAM_Y + 10, 12, CAM_Y + 18, 0, CAM_Y + 18);
      s.bezierCurveTo(-12, CAM_Y + 18, -14, CAM_Y + 10, -22, CAM_Y + 9);
      s.closePath();
      caps.mesh(ext(s, cz - 8, cz + 8, 0.8).translate(x0, 0, 0), 'alloy');
      for (const d of [-17.5, 17.5]) caps.bolt([x0 + d, CAM_Y + 9.6, cz], [0, 1, 0], 6);
    }
  }

  const chain = b.part({ id: 'camChain', name: 'Cam chain', system: 'top', vital: true, note: 'Runs up the middle of the engine between the cylinders.', data: [['Sprockets', `${TEETH.crankSprocket} : ${TEETH.camSprocket} (estimated)`]], first: ['tensioner', 'coverGasket'], pull: [0, 200, 0] });
  const wheels = [{ x: 0, y: -L.HEAD_Y, r: L.CRANK_SPROCKET_R }, { x: CAM_X, y: CAM_Y, r: L.CAM_SPROCKET_R }, { x: -CAM_X, y: CAM_Y, r: L.CAM_SPROCKET_R }];
  const loop = new Chain(chain, wheels, L.CAM_PITCH, 9, CHAIN_Z);
  a.animate.push((v) => loop.move(-DIR * v.crank * L.CRANK_SPROCKET_R));

  const tens = b.part({
    id: 'tensioner', name: 'Cam chain tensioner and guides', system: 'top', vital: true,
    note: 'A spring-loaded plunger at the back pushes the slipper blade against the slack run.', first: [], pull: [-90, 40, 0],
  });
  const run = (side: 1 | -1): P2[] => {
    const rise = CAM_Y + L.HEAD_Y;
    const d = Math.hypot(CAM_X, rise);
    const ang = Math.atan2(rise, CAM_X) - Math.acos((L.CRANK_SPROCKET_R - L.CAM_SPROCKET_R) / d);
    const n: P2 = [Math.cos(ang), Math.sin(ang)];
    const p0: P2 = [L.CRANK_SPROCKET_R * n[0], L.CRANK_SPROCKET_R * n[1] - L.HEAD_Y];
    const p1: P2 = [CAM_X + L.CAM_SPROCKET_R * n[0], CAM_Y + L.CAM_SPROCKET_R * n[1]];
    return Array.from({ length: 12 }, (_, i) => {
      const t = 0.1 + (0.74 * i) / 11;
      return [side * (p0[0] + (p1[0] - p0[0]) * t + 3.4), p0[1] + (p1[1] - p0[1]) * t] as P2;
    });
  };
  for (const s of [1, -1] as const) {
    const pts = run(s);
    const blade = poly([...pts, ...pts.map(([x, y], i) => [x + s * (3 + 3.2 * Math.sin((i / 11) * Math.PI)), y] as P2).reverse()]);
    tens.mesh(ext(blade, CHAIN_Z - 5, CHAIN_Z + 5, 0.6), s > 0 ? 'slipper' : 'plastic');
  }
  const lifter = tens.sub();
  lifter.position.set(-wide(66), 142, CHAIN_Z);
  lifter.rotation.z = 0.12;
  tens.mesh(merge(box(-10, -4, -20, 20, -11, 11), new T.CylinderGeometry(9.5, 9.5, 24, 24).rotateZ(Math.PI / 2).translate(-20, 0, 0), new T.CylinderGeometry(5, 5, 24, 16).rotateZ(Math.PI / 2).translate(6, 0, 0)), 'alloy', lifter);
  for (const y of [157, 127]) tens.bolt([-wide(77), y, CHAIN_Z], [-1, 0, 0], 6);

  // --- Ignition -------------------------------------------------------------------------
  const plugs = b.part({
    id: 'plugs', name: 'Spark plugs', system: 'top',
    note: 'Pull these after a run to read the mixture: chalky is lean, tan is right, sooty is rich.',
    data: [['Type', 'NGK CR8EH-9'], ['Gap', '0.8 to 0.9 mm'], ['Torque', '12 Nm']], first: ['plugLeads'], pull: [0, 170, 0],
  });
  CYL_Z.forEach((z, i) => {
    const g = plugs.sub();
    g.position.set(0, 0, z);
    plugs.mesh(merge(cylY(4.6, 175, 195), cylY(6.6, 195, 200), new T.CylinderGeometry(9.2, 9.2, 10, 6).translate(0, 206, 0)), 'plate', g);
    plugs.mesh(latheY([[0, 246], [3, 246], [4.8, 243], [4.8, 214], [5.6, 211], [0, 211]], 24), 'porcelain', g);
    plugs.mesh(cylY(2.6, 246, 254), 'steel', g);
    const tip = plugs.mesh(merge(cylY(2.2, 171.5, 176), box(-4.4, -3, 168.6, 176, -1.2, 1.2), box(-4.4, 1.2, 168.6, 169.8, -1.2, 1.2)), 'porcelain', g);
    const own = (tip.material as T.MeshStandardMaterial).clone();
    tip.userData.base = own;
    tip.material = own;
    a.plugTips[CYL[i]] = own;
  });

  const leads = b.part({ id: 'plugLeads', name: 'Plug caps and leads', system: 'top', note: 'One coil per cylinder, fired by the pulse rotor on the end of the crank.', data: [['Ignition', 'Digital transistorised'], ['Firing order', [...fireAt.keys()].sort((p, q) => fireAt[p] - fireAt[q]).map((c) => c + 1).join('-')]], pull: [0, 150, 0] });
  for (const z of CYL_Z) {
    leads.mesh(latheY([[6.4, 212], [9, 212], [9.4, 300], [14.5, 306], [15, 318], [10, 326], [6, 330], [0, 330]], 28).translate(0, 0, z), 'rubber');
  }
  for (const { z, cyl, at: [x, y] = [-98, 378] } of L.COILS) {
    for (const c of cyl) {
      const plug = CYL_Z[CYL.indexOf(c)];
      const w: P3[] = [[0, 326, plug], [(x * 4) / 98, 352, plug], [(x * 34) / 98, y - 6, (plug + z) / 2], [x - Math.sign(x) * 24, y, z]];
      leads.mesh(pipe(curve(w), 3.6, 40, 10), 'rubber');
    }
    leads.mesh(merge(box(x - 24, x + 24, y - 16, y + 16, z - 15, z + 15), box(x - 14, x + 14, y - 22, y + 22, z - 8, z + 8)), 'plastic');
  }
}
const TAU5 = (Math.PI * 2) / 5;
