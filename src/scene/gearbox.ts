import * as T from 'three';
import { TAU, type EngineSpec } from '../sim/spec';
import type { Assembly, Part } from './assembly';
import { cylZ, ext, gearShape, merge, meshPhase, outline, poly, ring, type Circle, type Geo, type P2 } from './kit';
import type { Layout } from './layout';
import { packExtra } from './sides';

/*
 * Six speeds, laid out the usual Honda way. All six pairs are always in mesh, and in each pair one gear spins freely on
 * its shaft. Three pieces slide: 3 and 4 together on the input shaft, 5 and 6 each on the output shaft. Pushed against a
 * free neighbour, their dogs lock it to the shaft, and that is the gear you are in.
 */

/** From the clutch side: the pair, how wide it is, and the room before the next. A CB500's, mm. */
const ROW: [gear: number, width: number, gap: number][] = [[1, 16, 5.5], [5, 17, 5.5], [4, 13, 7], [3, 13, 5.5], [6, 17, 5.5], [2, 15, 0]];
const THROW = 5;
const DOGS = 6;
const DOG_LENGTH = 4.5;
/** Radii between which the dogs stand, on either shaft. */
const DOG_IN: P2 = [13.6, 18.4];
const DOG_OUT: P2 = [18.5, 25];
const SHAFT_IN = 11;
const SHAFT_OUT = 13;
const DRUM_R = 19;

/** Where each fork is in gears one to six: 1 pushed to the right, −1 to the left. */
const MOVES = {
  34: [0, 0, 0, 0, 1, -1],
  5: [1, 0, 0, -1, 0, 0],
  6: [0, -1, 1, 0, 0, 0],
};
type Fork = keyof typeof MOVES;
const FORKS = [34, 5, 6] as Fork[];

const ease = (t: number): number => {
  const x = Math.max(0, Math.min(1, (t - 0.15) / 0.7));
  return x * x * (3 - 2 * x);
};
/** Place of a fork at a drum position, which goes round with six gears to the turn. */
export function forkAt(fork: Fork, drum: number): number {
  const d = ((drum % 6) + 6) % 6;
  const i = Math.floor(d);
  const [a, b] = [MOVES[fork][i], MOVES[fork][(i + 1) % 6]];
  // Neutral sits halfway between first and second.
  if (i === 0) return d < 0.5 ? a * (1 - ease(2 * d)) : b * ease(2 * d - 1);
  return a + (b - a) * ease(d - i);
}

/** Positions that follow from the teeth, the shaft distance and the walls. Engine frame, mm. */
export function gearboxPlan({ CLUTCH_X, GEARBOX }: Pick<Layout, 'CLUTCH_X' | 'GEARBOX'>, { gears }: EngineSpec) {
  const { c, z: [left, right] } = GEARBOX!;
  const total = ROW.reduce((sum, [, width, gap]) => sum + width + gap, 0);
  const k = Math.min(1.25, (right - left - 24) / total);
  let z = (left + right + total * k) / 2;
  const at: P2[] = [];
  for (const [gear, width, gap] of ROW) {
    at[gear] = [z - width * k, z];
    z -= (width + gap) * k;
  }
  const from = (x: number, y: number): P2 => [CLUTCH_X + x * c, y * c];
  return {
    c, k, at,
    reach: THROW * k,
    dog: DOG_LENGTH * k,
    module: (gear: number) => (2 * c) / (gears![gear - 1][0] + gears![gear - 1][1]),
    input: from(0, 0),
    output: from(-1, 0),
    drum: from(-0.55, -1.16),
    spindle: from(-1.42, -1.02),
    rods: { in: from(-0.08, -0.77), out: from(-1.13, -0.97) },
  };
}

/** How far the input shaft has to turn before a gear's dogs face their slots. Shaft angles as drawn, anticlockwise. */
export const dogsOf = ({ gears }: EngineSpec) => (gear: number, input: number, output: number): number => {
  const [driven, driving] = gears![gear - 1];
  const step = driving / driven;
  const pitch = TAU / DOGS;
  const off = (angle: number) => angle - pitch * Math.round(angle / pitch);
  return gear < 5 ? off(-input * step - output) / step : off(-output / step - input);
};

const arms = (n: number, f: (angle: number) => Geo): Geo[] => Array.from({ length: n }, (_, i) => f((i * TAU) / n));

function sector([r0, r1]: P2, from: number, to: number): T.Shape {
  const s = new T.Shape();
  s.absarc(0, 0, r1, from, to, false);
  s.absarc(0, 0, r0, to, from, true);
  s.closePath();
  return s;
}

const teeth = (count: number, module: number, bore: number, z: P2, phase = 0): Geo => ext(gearShape(count, module, bore), ...z, 0, 10, false).rotateZ(phase);

/** A gear that spins on its shaft, with slots for the dogs of its neighbour. Its teeth are turned by `phase`, its slots are not. */
function freeGear(count: number, module: number, bore: number, slots: P2, z: P2, phase: number): Geo {
  const s = gearShape(count, module, bore);
  for (let i = 0; i < DOGS; i++) {
    const mid = (i * TAU) / DOGS - phase;
    s.holes.push(new T.Path(sector([slots[0] - 0.8, slots[1] + 0.8], mid - 0.34, mid + 0.34).getPoints(6)));
  }
  return ext(s, ...z, 0, 10, false).rotateZ(phase);
}

/** Dogs on a face, pointing along `dir`. */
const dogs = (ring: P2, face: number, dir: 1 | -1, length: number): Geo[] =>
  arms(DOGS, (b) => ext(sector(ring, b - 0.17, b + 0.17), Math.min(face, face + dir * length), Math.max(face, face + dir * length), 0.4, 4));

const splines = (r: number, z0: number, z1: number): Geo => ext(gearShape(16, (2 * r) / 16, 0), z0, z1, 0, 4, false);

/** The selector drum: a cylinder with a groove for each fork, whose wander along the drum is what moves it. */
function drumGeo(r: number, z0: number, z1: number, grooves: { at: number; z: number; fork: Fork }[], reach: number): Geo {
  const n = 120;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const b = (i / n) * TAU;
    const line: P2[] = [[r, z0]];
    for (const g of grooves) {
      const mid = g.z + reach * forkAt(g.fork, ((g.at - b) * 6) / TAU);
      line.push([r, mid - 3], [r - 4, mid - 3], [r - 4, mid + 3], [r, mid + 3]);
    }
    line.push([r, z1]);
    return line.map(([q, z]) => new T.Vector3(q * Math.cos(b), q * Math.sin(b), z));
  });
  const pos: number[] = [];
  const normal: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < rows[0].length; j++) {
    const [a, b, c, d] = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]];
    const out = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const p of [a, b, c, a, c, d]) {
      pos.push(p.x, p.y, p.z);
      normal.push(out.x, out.y, out.z);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

export function buildGearbox(a: Assembly): void {
  const { L, spec } = a;
  const gears = spec.gears!;
  const plan = gearboxPlan(L, spec);
  const { k, at, module, reach, dog: length } = plan;
  const [left, right] = L.GEARBOX!.z;
  const list = (row: (gear: number) => string): [string, string][] => ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'].map((name, i) => [name, row(i + 1)]);

  const input = a.part({
    id: 'mainshaft', name: 'Gearbox input shaft', system: 'gearbox',
    note: 'The clutch turns it. First and second are fixed to it, fifth and sixth spin freely on it, and third and fourth are one piece that slides between those two.',
    data: list((g) => `${gears[g - 1][1]} teeth`), first: ['lowerCase', 'shiftForks', 'clutchCentre'], pull: [30, -210, 0],
  });
  const output = a.part({
    id: 'countershaft', name: 'Gearbox output shaft', system: 'gearbox',
    note: 'Always in mesh with the other shaft, so every gear in here is turning. First to fourth spin freely until fifth or sixth slides over and locks one of them to the shaft with its dogs.',
    data: list((g) => `${gears[g - 1][0]} teeth, ${spec.ratios![g - 1].toFixed(3)} : 1`), first: ['lowerCase', 'shiftForks', 'frontSprocket'], pull: [-170, -190, 0],
  });
  const on = (p: Part, [x, y]: P2): T.Group => {
    const g = p.sub();
    g.position.set(x, y, 0);
    return g;
  };
  const gi = on(input, plan.input);
  const go = on(output, plan.output);

  // --- Shafts and bearings --------------------------------------------------------------
  const clutchEnd = 152 + packExtra(spec.clutch!) + L.CLUTCH_DZ;
  const neck = 13 * L.CLUTCH_K;
  const slide = (g: number): P2 => [at[g][0] - 4 * k, at[g][1] + 4 * k];
  input.mesh(merge(
    cylZ(SHAFT_IN - 1, left - 3, right), cylZ(neck, right - 2, clutchEnd), splines(SHAFT_IN + 0.4, at[3][0] - 4 * k, at[4][1] + 4 * k),
    ...[1, 2].map((g) => teeth(gears[g - 1][1], module(g), SHAFT_IN - 2, at[g])),
  ), 'gear', gi);
  output.mesh(merge(cylZ(SHAFT_OUT - 1, L.REAR.z - 12, right + 2), ...[5, 6].map((g) => splines(SHAFT_OUT + 0.4, ...slide(g)))), 'steel', go);
  const ball = (z: number, r0: number, r1: number): Geo[] => {
    const [mid, b] = [(r0 + r1) / 2, (r1 - r0) * 0.26];
    return [ring(r1, r1 - 3, z - 5, z + 5, 0.4), ring(r0 + 2.4, r0, z - 5, z + 5, 0.4), ...arms(9, (t) => new T.SphereGeometry(b, 10, 8).translate(mid * Math.cos(t), mid * Math.sin(t), z))];
  };
  input.mesh(merge(...ball(right - 1, neck, 22), ring(16, SHAFT_IN - 1, left - 3, left + 8, 0.4)), 'plate', on(input, plan.input));
  output.mesh(merge(...ball(left + 1, SHAFT_OUT - 1, 24), ring(19, SHAFT_OUT - 1, right - 8, right + 2, 0.4)), 'plate', on(output, plan.output));
  output.mesh(ring(24, SHAFT_OUT - 0.6, L.SHELLS[0].z[0] - 5, L.SHELLS[0].z[0] + 2, 0.6), 'rubber', on(output, plan.output));

  // --- The pieces that slide ------------------------------------------------------------
  /** Middle of the groove each fork runs in. */
  const groove = { 34: (at[3][1] + at[4][0]) / 2, 5: at[5][0] + 3.5 * k, 6: at[6][1] - 3.5 * k };
  const cluster = input.sub(gi);
  input.mesh(merge(
    teeth(gears[3][1], module(4), SHAFT_IN + 1, at[4]), teeth(gears[2][1], module(3), SHAFT_IN + 1, at[3]), ring(15.4, SHAFT_IN + 1, at[3][1], at[4][0]),
    ...dogs(DOG_IN, at[4][1], 1, length), ...dogs(DOG_IN, at[3][0], -1, length),
  ), 'subGear', cluster);
  const slider = (g: 5 | 6): T.Group => {
    const s = output.sub(go);
    const [z0, z1] = at[g];
    // The groove is on the side of the other slider, the teeth on the side of the wall.
    const collar: P2 = g === 5 ? [z0, z0 + 7 * k] : [z1 - 7 * k, z1];
    const cut: P2 = g === 5 ? [collar[1], z1] : [z0, collar[0]];
    const lip: P2 = g === 5 ? [z0, z0 + 1.8 * k] : [z1 - 1.8 * k, z1];
    output.mesh(merge(
      teeth(gears[g - 1][0], module(g), SHAFT_OUT + 1, cut), ring(21, SHAFT_OUT + 1, ...collar), ring(25.5, SHAFT_OUT + 1, ...lip),
      ...dogs(DOG_OUT, z1, 1, length), ...dogs(DOG_OUT, z0, -1, length),
    ), 'subGear', s);
    return s;
  };
  const [five, six] = [slider(5), slider(6)];

  // --- The gears that spin freely -------------------------------------------------------
  const free = [1, 2, 3, 4, 5, 6].map((g) => {
    const [driven, driving] = gears[g - 1];
    const out = g < 5;
    const p = out ? output : input;
    const spin = p.sub(on(p, out ? plan.output : plan.input));
    const phase = out ? meshPhase(driving, 0, driven, Math.PI) : meshPhase(driven, 0, driving, 0);
    p.mesh(freeGear(out ? driven : driving, module(g), out ? SHAFT_OUT + 1.6 : SHAFT_IN + 0.6, out ? DOG_OUT : DOG_IN, at[g], phase), 'gear', spin);
    p.mesh(ring(out ? SHAFT_OUT + 1.6 : SHAFT_IN + 0.6, out ? SHAFT_OUT - 1 : SHAFT_IN - 1, at[g][0] - 0.4, at[g][1] + 0.4), 'bearing', spin);
    return { spin, out, step: driving / driven };
  });

  // --- Selector --------------------------------------------------------------------------
  const forks = a.part({
    id: 'shiftForks', name: 'Selector drum and forks', system: 'gearbox',
    note: 'Each push of the pedal turns the drum a sixth of a turn. The grooves cut in it wander from side to side and drag the forks along, never two gears at once.',
    data: [['Pattern', 'One down, five up'], ['Drum', '60° a gear, 30° to neutral']], first: ['lowerCase', 'oilPump'], pull: [-70, -290, 0],
  });
  const [dx, dy] = plan.drum;
  const place = { 34: { rod: plan.rods.in, shaft: plan.input }, 5: { rod: plan.rods.out, shaft: plan.output }, 6: { rod: plan.rods.out, shaft: plan.output } };
  const pinAt = (f: Fork) => Math.atan2(place[f].rod[1] - dy, place[f].rod[0] - dx);
  const drum = on(forks, plan.drum);
  const ends: P2 = [groove[6] - 15 * k, groove[5] + 15 * k];
  forks.mesh(merge(
    drumGeo(DRUM_R, ...ends, FORKS.map((fork) => ({ fork, z: groove[fork], at: pinAt(fork) })).sort((p, q) => p.z - q.z), reach),
    cylZ(DRUM_R, ends[0] - 0.6, ends[0] + 0.1), cylZ(DRUM_R, ends[1] - 0.1, ends[1] + 0.6), cylZ(8, left - 3, right + 2),
  ), 'alloy', drum);
  // Six dimples for the sprung roller that clicks it into place, and six pins for the pedal's claw to push on.
  const rim = (b: number): number => 15 + 2.2 * Math.cos(6 * b);
  const star = poly(Array.from({ length: 48 }, (_, i): P2 => {
    const b = (i / 48) * TAU;
    return [rim(b) * Math.cos(b), rim(b) * Math.sin(b)];
  }));
  const face = ends[1] + 6;
  forks.mesh(ext(star, face - 5, face, 0.4), 'darkSteel', drum);
  forks.mesh(merge(...arms(6, (b) => cylZ(1.8, face - 1, face + 7, 10 * Math.cos(b), 10 * Math.sin(b), 12))), 'steel', drum);
  const ROLLER = 5;
  const hinge: P2 = [dx - 32, dy - 14];
  const seat: P2 = [32, 14 - rim(Math.PI / 6) - ROLLER];
  const stopper = on(forks, hinge);
  forks.mesh(merge(ext(outline([{ x: 0, y: 0, r: 6.5 }, { x: seat[0], y: seat[1], r: 4 }]), face + 0.5, face + 2.5, 0.3), cylZ(3, face - 5, face + 3, 0, 0, 16)), 'plate', stopper);
  forks.mesh(cylZ(ROLLER, face - 5, face, ...seat, 20), 'bearing', stopper);
  forks.mesh(merge(...Object.values(plan.rods).map(([x, y]) => cylZ(5.4, left - 3, right + 2, x, y))), 'steel');
  const slides = FORKS.map((f) => {
    const { rod: [rx, ry], shaft: [sx, sy] } = place[f];
    const [r0, r1]: P2 = f === 34 ? [15.8, 24] : [21.4, 29];
    const half = 2.3 * k;
    const toRod = Math.atan2(ry - sy, rx - sx);
    // Round the back of the gear, clear of the other shaft.
    const arc: P2 = f === 34 ? [-2.45, 0.2] : [-3.5, -0.9];
    const d = Math.hypot(rx - sx, ry - sy);
    const blade: P2[] = [[r0 + 2.5, -11], [d - 5, -7], [d - 5, 7], [r0 + 2.5, 11]];
    const move = forks.sub();
    const pin = pinAt(f) + Math.PI;
    const reachPin = Math.hypot(rx - dx, ry - dy) - DRUM_R + 3.4;
    forks.mesh(merge(
      ext(sector([r0, r1], ...arc), -half, half, 0.4).translate(sx, sy, groove[f]),
      ext(poly(blade), -half, half, 0.4).rotateZ(toRod).translate(sx, sy, groove[f]),
      ring(9, 5.6, groove[f] - 9 * k, groove[f] + 9 * k, 0.6, rx, ry),
      new T.CylinderGeometry(2.7, 2.7, reachPin - 6, 14).rotateZ(-Math.PI / 2).translate(6 + (reachPin - 6) / 2, 0, 0).rotateZ(pin).translate(rx, ry, groove[f]),
    ), 'bearing', move);
    return { f, move };
  });
  const sliding: Record<Fork, T.Group> = { 34: cluster, 5: five, 6: six };

  // --- From the pedal ----------------------------------------------------------------------
  const spindle = a.part({
    id: 'shiftShaft', name: 'Gear change shaft', system: 'gearbox', inside: 'lowerCase',
    note: 'The pedal rocks it a few degrees. The claw on its end catches a pin and takes the drum round one notch, then slips back over the next pin.',
    first: ['gearPedal', 'lowerCase'], pull: [0, -260, 0],
  });
  const rock = on(spindle, plan.spindle);
  // The claw ducks under the rod the forks slide on.
  const [sx, sy] = plan.spindle;
  const knee: Circle = { x: plan.rods.out[0] + 1 - sx, y: plan.rods.out[1] - 15 - sy, r: 5.5 };
  const claw = [[{ x: 0, y: 0, r: 8 }, knee], [knee, { x: dx - 9 - sx, y: dy - 3 - sy, r: 3.5 }]].map((cs) => ext(outline(cs), face + 3.5, face + 6.5, 0.4));
  spindle.mesh(cylZ(6, L.REAR.z - 34.5, face + 9), 'steel', rock);
  spindle.mesh(merge(...claw), 'plate', rock);
  spindle.mesh(ring(11, 5.9, L.SHELLS[0].z[0] - 4, L.SHELLS[0].z[0] + 2, 0.6), 'rubber', rock);

  a.dogs = dogsOf(spec);
  a.animate.push((v) => {
    gi.rotation.z = v.clutch;
    go.rotation.z = -v.output;
    for (const { spin, out, step } of free) spin.rotation.z = out ? -v.clutch * step : v.output / step;
    drum.rotation.z = (v.drum * TAU) / 6;
    stopper.rotation.z = (rim(Math.PI / 6) - rim(-Math.PI / 2 - drum.rotation.z)) / seat[0];
    rock.rotation.z = v.foot * 0.145;
    for (const { f, move } of slides) move.position.z = sliding[f].position.z = reach * forkAt(f, v.drum);
  });
}
