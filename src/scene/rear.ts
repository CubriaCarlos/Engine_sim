import * as T from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, type EngineSpec } from '../sim/spec';
import type { Assembly, Part } from './assembly';
import { Chain } from './chain';
import { box, chainR, cylZ, disc, ext, hole, lathe, merge, outline, pipe, poly, ring, sprocketShape, strip, type Circle, type Geo, type P2, type P3 } from './kit';
import type { Layout } from './layout';
import { brakeWork } from './pedals';

/** 5/8 inch. */
const PITCH = 15.875;
/** Between the inner plates, by trade size. */
const ROLLER = { 525: 7.94, 530: 9.53 };
/** The bench's floor, and how far off it the tyre hangs. */
const FLOOR = -338;
const AIR = 18;

const arms = (n: number, f: (angle: number) => Geo): Geo[] => Array.from({ length: n }, (_, i) => f((i * TAU) / n));

/** Where the axle is: as far back as the chain lets it, and high enough for the tyre to clear the floor. */
export function rearAxle({ CLUTCH_X, GEARBOX }: Pick<Layout, 'CLUTCH_X' | 'GEARBOX'>, { chain, final, wheelR }: EngineSpec): P2 {
  const [driven, driving] = final[0];
  const spare = chain!.links - (driven + driving) / 2;
  const bend = ((driven - driving) / TAU) ** 2;
  const apart = (PITCH * (spare + Math.sqrt(spare * spare - 8 * bend))) / 4;
  const y = FLOOR + AIR + wheelR * 1000;
  return [CLUTCH_X - GEARBOX!.c - Math.sqrt(apart * apart - y * y), y];
}

/** A box-section arm through stations, each with its middle, height and thickness. Runs fore and aft. */
export function beam(stations: [P3, number, number][]): Geo {
  const rings = stations.map(([[x, y, z], h, w]) => {
    const e = Math.min(h, w) * 0.22;
    const [p, q] = [w / 2, h / 2];
    return ([[p, q - e], [p - e, q], [e - p, q], [-p, q - e], [-p, e - q], [e - p, -q], [p - e, -q], [p, e - q]] as P2[]).map(([dz, dy]): P3 => [x, y + dy, z + dz]);
  });
  const pos: number[] = [];
  // Stations are listed front to back.
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < 8; j++) {
    const [a, b, c, d] = [rings[i][j], rings[i][(j + 1) % 8], rings[i + 1][(j + 1) % 8], rings[i + 1][j]];
    pos.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  for (const [r, back] of [[rings[0], false], [rings.at(-1)!, true]] as const) for (let j = 1; j < 7; j++) {
    pos.push(...r[0], ...(back ? [...r[j + 1], ...r[j]] : [...r[j], ...r[j + 1]]));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.6);
}

/** Tyre, rim and spokes, centred on z = 0. The hub is whatever suits what it bolts to. */
export function wheelGeo({ tyre: [width, , inch], wheelR }: EngineSpec, rim: number, spokes: number, hubR: number): { tyre: Geo; grooves: Geo; metal: Geo } {
  const R = wheelR * 1000;
  const bead = inch * 12.7;
  const half = rim / 2;
  const belly = bead + (R - bead) * 0.42;
  /** Round the tread, from one side wall to the other. */
  const tread = (t: number): P2 => [belly + (R - belly) * Math.cos(t) ** 0.8, (width / 2) * Math.sin(t)];
  const side = Array.from({ length: 25 }, (_, i) => tread(((i - 12) / 12) * (Math.PI / 2)));
  const tyre = lathe([[bead - 2, -half + 5], [bead + 5, -half + 1], ...side, [bead + 5, half - 1], [bead - 2, half - 5]], 96);
  const cuts: Geo[] = [];
  for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
    const start = ((i + (s > 0 ? 0.5 : 0)) / 22) * TAU;
    const line = Array.from({ length: 6 }, (_, j): P3 => {
      const [r, z] = tread(s * (0.16 + j * 0.17));
      const b = start + j * 0.035;
      return [(r - 0.9) * Math.cos(b), (r - 0.9) * Math.sin(b), z];
    });
    cuts.push(pipe(line, 1.9, 7, 5));
  }
  const lip = bead + 9;
  const metal: Geo[] = [lathe([
    [lip, -half], [lip, -half + 3], [bead, -half + 6], [bead - 4, -half * 0.55], [bead - 20, -half * 0.3], [bead - 20, half * 0.3], [bead - 4, half * 0.55], [bead, half - 6], [lip, half - 3], [lip, half],
    [bead - 7, half], [bead - 14, half * 0.5], [bead - 28, half * 0.26], [bead - 28, -half * 0.26], [bead - 14, -half * 0.5], [bead - 7, -half], [lip, -half],
  ], 96)];
  const w = 78 / spokes;
  metal.push(...arms(spokes, (b) => ext(poly([[hubR - 6, -w * 1.15], [bead - 24, -w * 0.72], [bead - 24, w * 0.72], [hubR - 6, w * 1.15]], 2), -half * 0.24, half * 0.24, 4).rotateZ(b + Math.PI / 2)));
  return { tyre, grooves: merge(...cuts), metal: merge(...metal) };
}

export function mountWheel(p: Part, spin: T.Object3D, spec: EngineSpec, rim: number, spokes: number, hubR: number): void {
  const { tyre, grooves, metal } = wheelGeo(spec, rim, spokes, hubR);
  p.mesh(tyre, 'tyre', spin);
  p.mesh(grooves, 'groove', spin).userData.small = true;
  p.mesh(metal, 'wheel', spin);
}

export const tyreName = ({ tyre: [w, h, d] }: EngineSpec): string => `${w}/${h}-${d}`;

/** Sprockets and chain. */
export function buildChainDrive(a: Assembly): void {
  const { L, spec } = a;
  const { z } = L.REAR;
  const [[driven, driving]] = spec.final;
  const { size, links } = spec.chain!;
  const front: Circle = { x: L.CLUTCH_X - L.GEARBOX!.c, y: 0, r: chainR(driving, PITCH) };
  const [ax, ay] = rearAxle(L, spec);
  const rear: Circle = { x: ax, y: ay, r: chainR(driven, PITCH) };
  const thick = ROLLER[size] * 0.42;
  const at = (p: Part, x: number, y: number): T.Group => {
    const g = p.sub();
    g.position.set(x, y, 0);
    return g;
  };

  // --- On the engine --------------------------------------------------------------------
  const cover = a.part({
    id: 'sprocketCover', name: 'Front sprocket cover', system: 'drive', note: 'Keeps your boot out of the chain, and collects a pound of old grease.', first: ['gearPedal'], pull: [0, 0, -120],
  });
  const face = L.SHELLS[0].z[0] - 7;
  const SWEEP = 1.74;
  const lid = new T.Shape();
  lid.absarc(0, 0, 60, -SWEEP, SWEEP, false);
  lid.closePath();
  const wall = Array.from({ length: 33 }, (_, i): P2 => {
    const b = SWEEP * (i / 16 - 1);
    return [60 * Math.cos(b), 60 * Math.sin(b)];
  });
  const bosses = [-1.6, 0, 1.6].map((b): P2 => [63 * Math.cos(b), 63 * Math.sin(b)]);
  const shut = z - 21;
  cover.mesh(merge(ext(lid, shut - 4, shut, 1.6), ext(strip(wall, 4), shut - 2, face), ...bosses.map(([x, y]) => cylZ(6.4, shut - 3, face, x, y, 18))).translate(front.x, 0, 0), 'cover');
  for (const [x, y] of bosses) cover.bolt([front.x + x, y, shut - 3], [0, 0, -1], 6);

  const small = a.part({
    id: 'frontSprocket', name: 'Front sprocket', system: 'drive', note: 'Splined to the gearbox output shaft. One tooth fewer here livens a bike up more than an expensive exhaust.',
    data: [['Teeth', `${driving}`]], first: ['sprocketCover', 'chain'], pull: [0, 0, -100],
  });
  const fs = at(small, front.x, 0);
  small.mesh(merge(ext(sprocketShape(driving, PITCH, 12.4), z - thick, z + thick, 0.8), ring(22, 12.4, z - 7, z + 7, 0.6)), 'gear', fs);
  small.mesh(merge(ring(15, 5, z - 11, z - 7, 0.4), cylZ(8.5, z - 17, z - 11, 0, 0, 6)), 'bolt', fs);

  // --- On the frame ----------------------------------------------------------------------
  const chain = a.part({
    id: 'chain', name: 'Drive chain', system: 'drive', note: 'Wants cleaning, oiling and a little slack. It is drawn without the slack.',
    data: [['Size', `${size}`], ['Links', `${links}`]], first: ['sprocketCover'], pull: [-60, -40, -190],
  }, null, a.chassis);
  const loop = new Chain(chain, [front, rear], PITCH, ROLLER[size] * 2.1, z);

  const big = a.part({
    id: 'rearSprocket', name: 'Rear sprocket', system: 'drive', note: 'Drives the wheel through rubber blocks in the hub, so a clumsy gear change does not reach your spine.',
    data: [['Teeth', `${driven}`], ['Final drive', `${spec.finalDrive.toFixed(3)} : 1`]], first: ['chain', 'rearWheel'], pull: [-160, 0, -150],
  }, null, a.chassis);
  const rs = at(big, ax, ay);
  const plate = sprocketShape(driven, PITCH, 44);
  for (let i = 0; i < 10; i++) hole(plate, 78 * Math.cos((i * TAU) / 10), 78 * Math.sin((i * TAU) / 10), i % 2 ? 11 : 8);
  big.mesh(ext(plate, z - thick, z + thick, 0.8), 'gear', rs);
  // The carrier reaches in from the chain line to the hub.
  big.mesh(merge(lathe([[14, z + 4], [64, z + 4], [64, z + 7], [48, z + 11], [44, -52], [14, -52]]), ...arms(5, (b) => cylZ(6, z - 8, z + 5, 55 * Math.cos(b), 55 * Math.sin(b), 6))), 'alloy', rs);

  const seatF = loop.seat(front);
  const seatR = loop.seat(rear);
  a.animate.push((v) => {
    fs.rotation.z = seatF - v.output;
    rs.rotation.z = seatR - v.wheel;
    loop.move((-v.wheel * driven * loop.pitch) / TAU);
  });
}

/** A wheel held from both sides, with whatever its brake needs built into the hub. */
export function buildRearWheel(a: Assembly): void {
  const { L, spec } = a;
  const { rim, spokes, brake } = L.REAR;
  const [ax, ay] = rearAxle(L, spec);
  const wheel = a.part({
    id: 'rearWheel', name: 'Back wheel', system: 'drive', note: 'What all of it is for. On the bench it hangs in the air, so it turns and goes nowhere.',
    data: [['Tyre', tyreName(spec)], ['Radius', `${Math.round(spec.wheelR * 1000)} mm`]], first: ['chain', 'rearBrake'], pull: [-430, 0, 0],
  }, null, a.chassis);
  const ws = wheel.sub();
  ws.position.set(ax, ay, 0);
  const hubR = brake.kind === 'drum' ? 92 : 40;
  mountWheel(wheel, ws, spec, rim, spokes, hubR);
  wheel.mesh(brake.kind === 'drum'
    ? lathe([[12, -50], [42, -50], [46, -30], [88, -16], [94, 0], [94, 46], [88, 46], [84, 2], [12, 0]], 64)
    : lathe([[12, -50], [44, -50], [44, -22], [36, -10], [36, 26], [52, 42], [52, rim / 2 - 8], [12, rim / 2 - 8]], 56), 'wheel', ws);
  if (brake.kind === 'disc') {
    const s = hole(disc(0, 0, brake.dia / 2), 0, 0, brake.dia / 2 - 34);
    for (let i = 0; i < 30; i++) {
      const r = brake.dia / 2 - 17 + 9 * Math.sin((i * TAU) / 6);
      hole(s, r * Math.cos((i * TAU) / 30), r * Math.sin((i * TAU) / 30), 3);
    }
    const zd = rim / 2 - 5;
    wheel.mesh(ext(s, zd, zd + 5, 0, 48), 'plate', ws);
    wheel.mesh(merge(...arms(5, (b) => box(40, brake.dia / 2 - 30, -9, 9, zd + 0.5, zd + 4.5).rotateZ(b))), 'darkSteel', ws);
  }
  a.animate.push((v) => {
    ws.rotation.z = -v.wheel;
  });
}

/** Two legs either side of the wheel, with the brake on the right one. The chain runs round the left one. */
export function buildSwingarm(a: Assembly): void {
  const { L, spec } = a;
  const { pivot: [px, py], z, rim, brake } = L.REAR;
  const [ax, ay] = rearAxle(L, spec);
  const R = spec.wheelR * 1000;
  const tyreHalf = spec.tyre[0] / 2;
  const arm = a.part({
    id: 'swingarm', name: 'Swingarm', system: 'drive', note: 'Hinges at the front so the wheel can follow the road. On the bike a shock absorber holds it up. Here the two plates stand in for the frame.',
    first: ['chain', 'rearWheel', 'rearSprocket', 'gearPedal', 'brakePedal'], pull: [-260, -30, 0],
  }, null, a.chassis);
  // Ahead of the tyre the legs can come in, beside it they cannot.
  const inner = Math.min(78, -z - 24);
  const beside = tyreHalf + 18;
  const front = ax + R;
  const outL = Math.max(beside, -z + 25);
  const outR = Math.max(beside, rim / 2 + 34);
  const leg = (s: 1 | -1, out: number): Geo => beam([
    [[px + 14, py, s * inner], 44, 30], [[px - 40, py - 2, s * inner], 50, 30], [[front - 4, (py + ay) / 2, s * beside], 50, 27],
    [[ax + 178, ay, s * (beside + (out - beside) * 0.3)], 46, 26], [[ax + 124, ay, s * out], 46, 24], [[ax + 52, ay, s * out], 46, 24], [[ax - 44, ay, s * out], 50, 22],
  ]);
  const brace = Math.max(front + 26, px - 92);
  arm.mesh(merge(
    leg(-1, outL), leg(1, outR), cylZ(24, -inner - 18, inner + 18, px, py), box(brace, px - 34, py - 18, py + 18, -inner - 4, inner + 4),
  ), 'alloy');
  const nut = (s: 1 | -1, out: number): Geo[] => [cylZ(15, s > 0 ? out + 11 : -out - 14, s > 0 ? out + 14 : -out - 11, ax, ay), cylZ(12, s > 0 ? out + 14 : -out - 23, s > 0 ? out + 23 : -out - 14, ax, ay, 6)];
  arm.mesh(merge(cylZ(9, -outL - 26, outR + 26, ax, ay), ...nut(-1, outL), ...nut(1, outR), ), 'steel');
  // Rubbing strip where the chain would otherwise saw through the leg.
  arm.mesh(box(px - 62, px + 8, py + 22, py + 28, -inner - 18, -inner + 14), 'plastic');
  framePlates(a, arm);

  const stop = a.part({
    id: 'rearBrake', name: 'Rear brake', system: 'drive',
    ...(brake.kind === 'disc'
      ? { note: 'A caliper on the swingarm squeezes the disc on the wheel. The front one does most of the work, this one keeps things tidy.', data: [['Disc', `${brake.dia} mm`]] as [string, string][] }
      : { note: 'Two shoes push outwards against the inside of the hub. Old-fashioned, and it does not mind the rain.', data: [['Drum', `${brake.dia} mm`]] as [string, string][] }),
    pull: [-40, -60, 200],
  }, null, a.chassis);
  const g = stop.sub();
  g.position.set(ax, ay, 0);
  const { rod, pulls, hose } = brakeWork(L);
  if (brake.kind === 'disc') {
    const zd = rim / 2 - 2.5;
    const r = brake.dia / 2 - 14;
    const at = 2.5;
    stop.mesh(merge(
      ext(poly([[-26, -22], [26, -22], [26, 24], [-26, 24]], 7), zd + 5, zd + 26, 2).rotateZ(at - Math.PI / 2).translate(r * Math.cos(at), r * Math.sin(at), 0),
      ext(poly([[-22, 14], [22, 14], [22, 28], [-22, 28]], 4), zd - 14, zd + 10, 1.4).rotateZ(at - Math.PI / 2).translate(r * Math.cos(at), r * Math.sin(at), 0),
      ext(outline([{ x: r * Math.cos(at) * 0.86, y: r * Math.sin(at) * 0.86, r: 15 }, { x: 0, y: 0, r: 22 }]), zd + 12, zd + 20, 1),
    ), 'darkSteel', g);
    stop.mesh(pipe([[r * Math.cos(at), r * Math.sin(at) + 18, zd + 18], [-20, 72, outR + 6], [80, 40, outR + 18], [220, 34, outR + 12], [front - ax + 20, 46, beside + 20], [hose[0] - ax - 30, hose[1] - ay + 14, hose[2] - 6], [hose[0] - ax, hose[1] - ay, hose[2]]], 3, 70, 8), 'rubber', g);
  } else {
    stop.mesh(merge(lathe([[12, 47], [86, 47], [88, 51], [60, 58], [30, 62], [12, 62]], 56), ring(20, 12, 60, outR - 13)), 'alloy', g);
    // The pedal's rod pulls the top of the arm forward, and the arm turns the cam between the shoes.
    const cam = stop.sub(g);
    cam.position.set(-58, -20, 0);
    const long = 82;
    stop.mesh(merge(ext(outline([{ x: 0, y: 0, r: 7 }, { x: 0, y: long, r: 7 }]), 62, 68, 0.8), cylZ(7, 56, 74)), 'alloy', cam);
    const link = stop.sub(g);
    const [ex, ey] = [rod[0] - ax, rod[1] - ay];
    const zr = L.SHELLS[0].z[1] + 48;
    stop.mesh(merge(cylZ(5, 58, 74, -58, long - 20), pipe([[-58, long - 20, 70], [60, 58, 76], [200, 50, 100], [ex - 60, ey + 6, zr], [ex, ey, zr]], 3, 50, 8), ring(7, 3, zr - 3.5, zr + 3.5, 0.6, ex, ey)), 'steel', link);
    a.animate.push((v) => {
      const pull = pulls * v.brake;
      link.position.x = pull;
      cam.rotation.z = -Math.asin(pull / long);
    });
  }
}

/** Struts that tie the swingarm's pivot to the back of the engine, one pair each side, above and below its flange. */
export function framePlates(a: Assembly, arm: Part): void {
  const { L } = a;
  const { pivot: [px, py] } = L.REAR;
  const x = Math.min(...L.FLANGE.outer.map(([x]) => x)) + 14;
  const [left, right] = L.SHELLS[0].z;
  const strut = (y: number): T.Shape => outline([{ x, y, r: 12 }, { x: px, y: py, r: 22 }].sort((p, q) => q.y - p.y));
  arm.mesh(merge(...[left - 9, right + 1].flatMap((z) => [ext(strut(22), z, z + 8, 1), ext(strut(-22), z, z + 8, 1)])), 'darkSteel');
  arm.mesh(merge(cylZ(8, left - 14, right + 14, px, py), ...[left - 16, right + 9].map((z) => cylZ(13, z, z + 7, px, py, 6))), 'bolt');
  for (const y of [22, -22]) for (const [z, s] of [[left - 9, -1], [right + 9, 1]]) arm.bolt([x, y, z], [0, 0, s], 8);
}
