import * as T from 'three';
import type { Assembly, Bank, Part } from './assembly';
import type { Row } from './layout';
import { box, curve, cut, cylX, cylY, cylZ, ext, extY, hole, lathe, latheY, merge, pipe, poly, rect, ring, spring, strip, type Geo, type P2 } from './kit';

export function buildAirbox(a: Assembly): void {
  const { L } = a;
  const { CYL_Z } = L;
  const box0 = L.tract(L.MOUTH);
  const airbox = a.part({
    id: 'airbox', name: 'Airbox', system: 'intake',
    note: 'A still volume of air for both carburettors to breathe from. Without it the mixture goes lean and the intake gets loud.',
    first: ['filter'], pull: [-250, 70, 0],
  });
  const bx = box0[0] + 6;
  const prof: P2[] = [[bx, 192], [bx, 316], [bx - 40, 348], [bx - 150, 342], [bx - 176, 300], [bx - 170, 206], [bx - 140, 182], [bx - 30, 178]];
  const shell = strip([...prof, prof[0]], 4);
  const side = poly(prof, 14);
  const sideL = poly(prof, 14);
  const fx = bx - 92;
  const fy = 262;
  hole(sideL, fx, fy, 54);
  airbox.mesh(merge(ext(shell, -108, 108), ext(side, 106, 112, 2.4), ext(sideL, -112, -106, 1)), 'plastic');
  for (const z of CYL_Z) airbox.mesh(ring(27, 21, -5, 5, 1).rotateY(Math.PI / 2).rotateZ(L.CARB_AXIS - L.TILT).translate(box0[0], box0[1], z), 'rubber');
  airbox.mesh(pipe([[bx - 120, 340, 30], [bx - 126, 366, 30], [bx - 160, 384, 30], [bx - 196, 384, 30]], 21, 30, 24), 'plastic');

  const filter = a.part({ id: 'filter', name: 'Air filter', system: 'intake', note: 'Pleated paper. A clogged one strangles the engine and enriches the mixture.', pull: [0, 30, -230] });
  const pleats = new T.Shape();
  for (let i = 0; i < 72; i++) {
    const b = (i / 72) * Math.PI * 2;
    const r = i % 2 ? 48 : 40;
    if (i) pleats.lineTo(r * Math.cos(b), r * Math.sin(b));
    else pleats.moveTo(r * Math.cos(b), r * Math.sin(b));
  }
  pleats.closePath();
  filter.mesh(ext(hole(pleats, 0, 0, 30), -98, 70).translate(fx, fy, 0), 'filter');
  filter.mesh(merge(ring(50, 28, 68, 74), lathe([[0, -120], [30, -120], [34, -117], [58, -117], [60, -113], [60, -109], [0, -109]])).translate(fx, fy, 0), 'plastic');
  for (let i = 0; i < 3; i++) {
    const b = 0.5 + (i * Math.PI * 2) / 3;
    filter.bolt([fx + 56 * Math.cos(b), fy + 56 * Math.sin(b), -117], [0, 0, -1], 5);
  }

}

export function buildCarbs(a: Assembly): void {
  for (const b of a.banks) buildCarbRow(b);
}

/** Lies along the intake: X points back at the head from where the carburettor or throttle body plugs into its boot. */
export function carbFrame({ PORT, BOOT, CARB_AXIS, CARB_K }: Row, p: Part, z: number): T.Group {
  const g = p.sub();
  g.position.set(PORT[0] - BOOT * Math.cos(CARB_AXIS), PORT[1] - BOOT * Math.sin(CARB_AXIS), z);
  g.rotation.z = CARB_AXIS;
  g.scale.setScalar(CARB_K);
  return g;
}

/** Boots for one row, bolted to the head. */
export function buildBoots(b: Bank): void {
  const { L } = b;
  const { CYL_Z, CARB_AXIS, PORT, CARB_K } = L;
  const boots = b.part({ id: 'boots', name: 'Intake boots', system: 'intake', note: `Rubber stubs between ${b.a.spec.jets ? 'carburettors' : 'throttle bodies'} and head. When one splits, unmetered air sneaks in and that cylinder runs lean.`, first: ['carbs'], pull: [-80, 40, 0] });
  for (const z of CYL_Z) {
    const g = boots.sub();
    g.position.set(PORT[0], PORT[1], z);
    g.rotation.z = CARB_AXIS;
    g.scale.setScalar(CARB_K);
    const far = L.BOOT / CARB_K;
    boots.mesh(lathe([[17, 0], [25, 0], [25.5, -4], [23.5, -7], [23, -24 - far], [26.5, -26 - far], [26.5, -36 - far], [23.4, -37 - far], [23.4, -24 - far]]).rotateY(Math.PI / 2).translate(-13, 0, 0), 'rubber', g);
    boots.mesh(merge(...[-18, -44 - far].map((x) => merge(ring(27.6, 26, -2.5, 2.5).rotateY(Math.PI / 2).translate(x, 0, 0), cylZ(2.4, -6, 6, x, 29)))), 'plate', g);
  }
}

/** Constant-velocity carburettors for one row. */
function buildCarbRow(b: Bank): void {
  buildBoots(b);
  const { a, L } = b;
  const { CYL, CYL_Z, CARB_AXIS, CARB_K, DIR } = L;
  const { spec } = a;
  const JETS = spec.jets!;
  /** Half the bore. */
  const R = (spec.carb.bore * 500) / CARB_K;
  /** Stood on end over a V, petrol lies along the bore instead of across it. */
  const upright = Math.abs(Math.sin(CARB_AXIS - DIR * L.TILT)) > 0.7;

  const carbs = b.part({
    id: 'carbs', name: 'Carburettor bodies', system: 'intake',
    note: 'Two constant-velocity Keihins. Your hand opens only the butterfly; engine vacuum decides how far the slide lifts.',
    data: [['Bore', `${spec.carb.bore * 1000} mm`], ['Main jet', `#${JETS.mainJet}`], ['Slow jet', `#${JETS.slowJet}`], ['Pilot screw', `${JETS.pilotTurns} turns out`], ['Float level', `${JETS.floatLevel} mm`]],
    first: ['airbox', 'carbTops', 'floatBowls'], pull: [-190, 90, 0],
  });
  const tops = b.part({ id: 'carbTops', name: 'Vacuum chamber tops', system: 'intake', note: 'Four screws, then the spring and the rubber diaphragm. A pinhole in that rubber and the slide never lifts.', pull: [0, 130, 0] });
  const bowls = b.part({ id: 'floatBowls', name: 'Float bowls', system: 'intake', note: 'A float shuts the needle valve when petrol reaches the set level. Too high and everything runs rich.', pull: [-20, -110, 0] });
  const guts = b.part({ id: 'carbGuts', inside: 'carbs', name: 'Slides, needles and jets', system: 'intake', note: 'Slide and tapered needle lift together; the needle uncovers more of its jet as it rises.', first: ['carbs'], pull: [-190, 150, 0] });

  const frame = (p: Part, z: number) => carbFrame(L, p, z);
  const SX = -78;
  const moving = CYL_Z.map((z) => {
    const b = frame(carbs, z);
    const alongX = (g: Geo) => g.rotateY(Math.PI / 2);
    const barrel = (x0: number, x1: number) => alongX(lathe([[R, x0], [22.6, x0], [22.6, x1], [R, x1], [R, x0]], 40));
    const mid = hole(rect(-25, 25, -27, 26, 6), 0, 0, R);
    carbs.mesh(merge(
      barrel(-46, -34), barrel(-112, -98),
      alongX(ext(hole(hole(mid, -19, 19, 0.5), 19, 19, 0.5), -100, -72, 1.4)).translate(0, 0, 0),
      alongX(ext(hole(rect(-24, 24, -24, 23, 8), 0, 0, R), -74, -44, 1.4)),
      latheY([[19, 22], [24, 22], [25, 38], [35, 43], [35, 48], [30, 48], [22, 41], [19, 41], [19, 22]]).translate(SX, 0, 0),
      extY(cut(rect(SX - 28, SX + 24, -24, 24, 6), rect(SX - 23, SX + 19, -19, 19, 4)), -32, -25, 0.8),
      cylX(4.5, -66, -44, -20, 20), cylZ(6, 24, 31, -56, 0), cylZ(6, -31, -24, -56, 0),
    ), 'carb', b);
    carbs.mesh(alongX(lathe([[R, -112], [18.5, -118], [22, -126], [30, -131], [31, -130], [23, -124], [20, -116], [19.5, -111]], 40)), 'plastic', b);
    carbs.mesh(merge(cylY(3, -36, -24, -50, 13), cylY(1, -40, -36, -50, 13)), 'brass', b);

    const t = frame(tops, z);
    tops.mesh(latheY([[35, 48.2], [35, 52], [32, 54], [31, 66], [27, 73], [16, 76], [0, 76.6]]).translate(SX, 0, 0), 'carb', t);
    const n = t.position.clone();
    for (let i = 0; i < 4; i++) {
      const w = Math.PI / 4 + (i * Math.PI) / 2;
      const q = new T.Vector3(SX + 32.5 * Math.cos(w), 52, 32.5 * Math.sin(w)).multiplyScalar(CARB_K).applyAxisAngle(new T.Vector3(0, 0, 1), CARB_AXIS).add(n);
      tops.bolt([q.x, q.y, q.z], [-Math.sin(CARB_AXIS), Math.cos(CARB_AXIS), 0], 3.6);
    }
    const slideSpring = tops.sub(t);
    slideSpring.position.set(SX, 20, 0);
    tops.mesh(spring(7, 0.7, 52, 11), 'steel', slideSpring);

    const o = frame(bowls, z);
    const bowlPlan = rect(SX - 25, SX + 21, -21, 21, 7);
    bowls.mesh(merge(extY(cut(bowlPlan, rect(SX - 21.5, SX + 17.5, -17.5, 17.5, 5)), -70, -32.4, 0.6), extY(rect(SX - 25, SX + 21, -21, 21, 7), -73, -69, 1.4), cylY(5, -80, -72, SX + 8, 0)), 'carb', o);
    const petrol = upright
      ? bowls.mesh(ext(rect(-69, -34, -17, 17, 4), 0, 1).rotateY(-Math.PI / 2).rotateX(-Math.PI / 2), 'fuel', o)
      : bowls.mesh(extY(rect(SX - 21, SX + 17, -17, 17, 4), 0, 1), 'fuel', o);
    petrol.castShadow = false;
    if (upright) petrol.position.x = SX + 17;
    else petrol.position.y = -69;
    const float = bowls.sub(o);
    bowls.mesh(merge(...[-10, 10].map((zz) => cylX(6.5, SX - 18, SX + 2, 0, zz)), box(SX + 1, SX + 12, -0.8, 0.8, -12, 12)), 'plastic', float);

    const u = frame(guts, z);
    const slide = guts.sub(u);
    guts.mesh(merge(extY(cut(rect(SX - 10, SX + 9, -15, 15, 5), rect(SX - 7, SX + 6, -12, 12, 3)), -16.6, 46), extY(rect(SX - 10, SX + 9, -15, 15, 5), -16.8, -13)), 'plastic', slide);
    guts.mesh(latheY([[0, -52], [0.5, -50], [1.25, -16], [1.3, 10], [0, 10]], 14).translate(SX, 0, 0), 'brass', slide);
    guts.mesh(latheY([[11, 42], [18, 45], [24, 40], [31, 47], [31, 47.8], [24, 41], [18, 46], [11, 43]], 40).translate(SX, 0, 0), 'rubber', slide);
    guts.mesh(merge(
      latheY([[1.6, -52], [3.4, -52], [3.4, -18], [1.6, -18]], 18), latheY([[0.8, -61], [3.8, -61], [3.8, -52], [0.8, -52]], 6),
    ).translate(SX, 0, 0), 'brass', u);
    guts.mesh(latheY([[0.5, -58], [2.4, -58], [2.4, -26], [0.5, -26]], 14).translate(SX + 12, 0, 0), 'brass', u);
    const fly = guts.sub(u);
    fly.position.set(-56, 0, 0);
    guts.mesh(cylX(R - 0.2, -0.7, 0.7, 0, 0, 40), 'brass', fly);
    guts.mesh(cylZ(2.6, -27, 27), 'steel', fly);
    return { slide, slideSpring, fly, petrol, float };
  });
  // Rails tie the carburettors together and carry the shared throttle shaft.
  if (CYL_Z.length > 1) {
    const reach = CYL_Z.at(-1)! - 23;
    const rail = frame(carbs, 0);
    carbs.mesh(merge(cylZ(3.4, -reach, reach, -92, 32), cylZ(3.4, -reach, reach, -52, -34), cylZ(2.6, 4 - reach, reach - 4, -56, 0), box(-62, -50, -10, 14, -6, -3)), 'steel', rail);
    carbs.mesh(merge(ring(15, 3, -2, 4, 0.8, -56, 0)), 'plate', rail);
  }
  const idle = frame(carbs, 0);
  carbs.mesh(merge(cylZ(5.5, L.IDLE_KNOB_Z, L.IDLE_KNOB_Z + 12, -44, -28, 12), cylZ(2, L.IDLE_KNOB_Z - 16, L.IDLE_KNOB_Z + 2, -44, -28)), 'plastic', idle);

  a.animate.push((v) => {
    moving.forEach((m, i) => {
      const lift = v.slides[CYL[i]] / CARB_K;
      m.slide.position.y = lift;
      m.slideSpring.position.y = 20 + lift;
      m.slideSpring.scale.y = (54 - lift) / 54;
      // Shut is nearly square to the bore; wide open is edge-on.
      m.fly.rotation.z = -v.fly[CYL[i]];
      const level = 24 + (JETS.floatLevel - v.fuel) * 0.9;
      if (upright) {
        m.petrol.scale.x = level;
        m.float.position.x = 18 - level;
        return;
      }
      m.petrol.scale.y = level;
      m.float.position.y = -69 + level - 1;
    });
  });
}

export function buildExhaust(a: Assembly): void {
  const { L } = a;
  const { ROUTES } = L;
  const headers = a.part({
    id: 'headers', name: 'Header pipes', system: 'exhaust',
    note: 'Each pipe carries one hard pulse per cycle. With 180° pins they arrive in pairs, then a long gap: that is the CB500 burble.',
    first: ['silencer'], pull: [210, -90, 0],
  });
  headers.mesh(merge(...ROUTES.header.map((r) => pipe(curve(r, 0.5), L.HEADER_R, 110, 22)), ...ROUTES.outlets.map(({ tail }) => pipe(tail, L.TAIL_R ?? 24, 40, 24))), 'header');
  if (L.COLLECTOR) headers.mesh(new T.SphereGeometry(27, 24, 16).scale(1.7, 0.95, 1.15).translate(...L.COLLECTOR), 'header');
  for (const { up, GROW, CYL_Z, DIR, TILT } of L.ROWS) {
    const e = up(71 + GROW.x, 191);
    // The way out of the port, in the engine frame.
    const out = (DIR > 0 ? -0.35 : Math.PI + 0.35) - TILT;
    const [nx, ny] = [Math.cos(out), Math.sin(out)];
    for (const z of CYL_Z) {
      headers.mesh(ext(hole(poly([[-30, -9], [30, -9], [30, 9], [-30, 9]], 8), 0, 0, 17), 0, 6, 1).rotateY(Math.PI / 2).rotateZ(out).translate(e[0] + 6 * nx, e[1] + 6 * ny, z), 'darkSteel');
      for (const d of [-23, 23]) headers.bolt([e[0] + 12.5 * nx, e[1] + 12.5 * ny, z + d], [nx, ny, 0], 6);
    }
  }
  const silencer = a.part({ id: 'silencer', name: 'Silencer', system: 'exhaust', note: 'Baffles and packing that knock the edge off each pulse. Remove it and apologise to the neighbours.', pull: [-240, 40, 90] });
  for (const { can } of ROUTES.outlets) {
    const [p0, p1] = can.map((p) => new T.Vector3(...p));
    const len = p0.distanceTo(p1);
    const g = silencer.sub();
    g.position.copy(p0);
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p1.clone().sub(p0).normalize());
    silencer.mesh(lathe([[23, -34], [27, -34], [27, 0], [44, 34], [52, 60], [54, 90], [54, len - 40], [50, len - 14], [38, len], [20, len], [20, len + 22], [17, len + 22], [17, len - 8], [0, len - 8]], 48), 'chrome', g);
    silencer.mesh(merge(ring(30, 27, -30, -22), box(-6, 6, 28, 36, -31, -21)), 'darkSteel', g);
  }
}

/** One radiator across the front, with a fan behind it. */
export function buildRadiator(a: Assembly): void {
  const { L } = a;
  const { at, half: w, inletZ, outletZ, k = 1 } = L.RADIATOR!;
  const rad = a.part({
    id: 'radiator', name: 'Radiator', system: 'cooling', note: 'Sits in the airflow. On a bench with no wind it relies on the fan.',
    data: [['Coolant', '2 l']], first: ['fan'], pull: [200, 40, 0],
  });
  const rg = rad.sub();
  rg.position.set(...at, 0);
  rg.rotation.z = 0.06;
  rg.scale.setScalar(k);
  const fins: Geo[] = [];
  for (let i = 0; i < 24; i++) fins.push(box(-11, 11, -96 + i * 8.3, -93.6 + i * 8.3, -w, w));
  rad.mesh(merge(...fins, box(-3, 3, -100, 100, -w, w)), 'radiator', rg);
  rad.mesh(merge(box(-15, 15, -104, 104, -w - 22, -w), box(-15, 15, -104, 104, w, w + 22), box(-15, 15, 98, 108, -w - 22, w + 22), box(-15, 15, -108, -98, -w - 22, w + 22)), 'radiator', rg);
  rad.mesh(merge(cylX(11, -26, -10, 100, inletZ), cylX(11, -22, -6, -96, outletZ)), 'radiator', rg);
  const mesh: Geo[] = [];
  for (let i = 0; i < 13; i++) mesh.push(box(16, 18, -96 + i * 16, -94 + i * 16, -w - 6, w + 6));
  rad.mesh(merge(...mesh, box(16, 18, -98, 98, -w - 8, -w - 5), box(16, 18, -98, 98, w + 5, w + 8)), 'plastic', rg);

  const fan = a.part({ ...FAN, data: fanData(a), pull: [-10, 210, 0] });
  const fg = fan.sub();
  fg.position.set(...L.FAN!, 0);
  fg.rotation.z = 0.06;
  fg.scale.setScalar(k);
  fan.mesh(merge(ring(80, 77, -7, 7, 1).rotateY(Math.PI / 2), cylX(18, -14, 0), ...[0, 1, 2].map((i) => box(-9, -6, 0, 78, -3, 3).rotateX((i * Math.PI * 2) / 3))), 'plastic', fg);
  const blades = fan.sub(fg);
  fan.mesh(merge(cylX(20, -3, 8), ...Array.from({ length: 6 }, (_, i) => new T.BoxGeometry(2, 54, 30).rotateY(0.55).translate(3, 46, 0).rotateX((i * Math.PI) / 3))), 'hose', blades);
  a.animate.push((v) => (blades.rotation.x = v.fan));
}

export const FAN = { id: 'fan', name: 'Cooling fan', system: 'cooling', note: 'Cuts in when the coolant gets hot and out again once it has done its job.' } as const;
export const fanData = ({ spec: { thermo } }: Assembly): [string, string][] => [['On', `${thermo.fanOn} °C (estimated)`], ['Off', `${thermo.fanOff} °C (estimated)`]];

/** Thermostat, water pump and the hoses between them and the engine. */
export function buildCooling(a: Assembly): void {
  buildThermostat(a);
  buildWaterPump(a);
}

export function buildThermostat(a: Assembly): void {
  const { L, spec: { thermo } } = a;
  const { ROUTES } = L;
  const stat = a.part({
    id: 'thermostat', name: 'Thermostat and hoses', system: 'cooling',
    note: 'A wax capsule keeps coolant circulating inside the engine until it is warm, then opens the way to the radiator.',
    data: [['Opens', `${thermo.opens} °C (estimated)`], ['Fully open', `${thermo.full} °C (estimated)`]], pull: [60, 200, 0],
  });
  const [sx, sy, sz] = L.THERMOSTAT;
  stat.mesh(merge(lathe([[0, -24], [16, -24], [22, -18], [22, 14], [27, 16], [27, 22], [20, 25], [16, 36], [0, 36]], 32).rotateX(-Math.PI / 2).translate(sx, sy, sz), cylX(12, sx - 21, sx + 23, sy + 6, sz)), 'alloy');
  stat.mesh(merge(cylY(14, sy + 34, sy + 42, sx, sz), cylY(18, sy + 40, sy + 45, sx, sz)), 'plate');
  stat.mesh(merge(pipe(ROUTES.hoseTop, 13.5, 30, 18), pipe(ROUTES.hoseHead, 13, 60, 18)), 'hose');
  const wax = stat.sub();
  stat.mesh(merge(cylY(14, sy + 12, sy + 15, sx, sz), cylY(5, sy - 8, sy + 12, sx, sz)), 'brass', wax);
  a.animate.push((v) => (wax.position.y = -9 * v.thermostat));
}

/** On the end of the oil pump's shaft. */
function buildWaterPump(a: Assembly): void {
  const { L } = a;
  const { ROUTES } = L;
  const front = L.ROWS.reduce((p, q) => (q.TILT > p.TILT ? q : p));
  const [px, py] = L.OIL_PUMP;
  const pump = a.part({ id: 'waterPump', name: 'Water pump', system: 'cooling', note: 'Shares its shaft with the oil pump, so it stops when the engine does.', first: ['bottomHose'], pull: [0, -20, -150] });
  const pg = pump.sub();
  pg.position.set(px, py, 0);
  pump.mesh(merge(lathe([[0, -138], [14, -138], [22, -134], [37, -130], [37, -122], [34, -119], [33, -108], [20, -100], [16, -96], [16, -86], [0, -86]], 40), cylX(12, 20, 44, 12, -126)), 'cover', pg);
  for (let i = 0; i < 3; i++) {
    const b = 0.4 + (i * Math.PI * 2) / 3;
    pump.bolt([px + 32 * Math.cos(b), py + 32 * Math.sin(b), -130.5], [0, 0, -1], 6);
  }
  const low = a.part({ id: 'bottomHose', name: 'Lower coolant hose', system: 'cooling', note: 'Cooled water on its way back from the radiator to the pump.', pull: [40, -60, -160] });
  low.mesh(pipe(ROUTES.hoseBottom, 13, 90, 18), 'hose');
  const jacket = a.part({ id: 'jacketPipe', name: 'Cylinder water pipe', system: 'cooling', note: 'Feeds the water jacket at the front of the cylinders.', first: ['headers'], pull: [90, 0, -120] });
  jacket.mesh(pipe(ROUTES.hosePump, 11, 90, 18), 'hose');
  jacket.mesh(merge(box(-9, 3, -13, 13, -30, 30), cylX(14, 0, 22)).rotateZ(-front.TILT).translate(...front.up(72 + front.GROW.x, 116), 0), 'alloy');
}
