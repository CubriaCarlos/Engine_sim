import { describe, expect, it } from 'vitest';
import { CB500_LAYOUT } from '../src/engines/cb500/layout';
import { CBF600N_LAYOUT } from '../src/engines/cbf600n/layout';
import { CBR600F3_LAYOUT } from '../src/engines/cbr600f3/layout';
import { PS125I_LAYOUT } from '../src/engines/ps125i/layout';
import { SPECS, type EngineId } from '../src/engines/specs';
import { VFR800_LAYOUT } from '../src/engines/vfr800/layout';
import { VTR1000F_LAYOUT } from '../src/engines/vtr1000f/layout';
import { dogsOf, forkAt, gearboxPlan } from '../src/scene/gearbox';
import { belt, chainR, type P2 } from '../src/scene/kit';
import type { Layout } from '../src/scene/layout';
import { toes } from '../src/scene/pedals';
import { rearAxle } from '../src/scene/rear';
import { Cams } from '../src/sim/cam';
import { cylVolume } from '../src/sim/engine';
import { DEG, type EngineSpec, type Side } from '../src/sim/spec';
import { EVERY, on } from './helpers';

const LAYOUTS: Record<EngineId, Layout> = {
  cb500: CB500_LAYOUT, cbr600f3: CBR600F3_LAYOUT, cbf600n: CBF600N_LAYOUT, vtr1000f: VTR1000F_LAYOUT, vfr800: VFR800_LAYOUT, ps125i: PS125I_LAYOUT,
};

/** Cycle angles at which the service manual has the valves pass 1 mm of lift: intake opens, shuts, exhaust opens, shuts. */
const AT_1MM: [EngineId, number, number, number, number][] = [
  ['vtr1000f', 360 - 20, 540 + 45, 180 - 50, 360 + 15],
  ['vfr800', 360 - 12, 540 + 33, 180 - 35, 360 + 10],
  ['ps125i', 360 - 10, 540 + 30, 180 - 35, 360 + 5],
];

/** Gearbox ratios as the makers print them. */
const RATIOS: [EngineId, number[]][] = [
  ['cb500', [3.461, 2.235, 1.75, 1.478, 1.28, 1.13]],
  ['cbf600n', [2.928, 2.062, 1.647, 1.368, 1.2, 1.086]],
  ['vtr1000f', [2.733, 1.812, 1.428, 1.206, 1.08, 0.961]],
  ['vfr800', [2.846, 2.062, 1.578, 1.291, 1.111, 0.965]],
];

describe('published figures', () => {
  const mine = ([id]: readonly unknown[]) => on(SPECS[id as EngineId]);
  it.each(([
    ['cb500', 499, 10.5, 1.947],
    ['cbr600f3', 600, 12, 1.864],
    ['cbf600n', 600, 11.6, 1.864],
    ['vtr1000f', 996, 9.4, 1.682],
    ['vfr800', 782, 11.6, 1.939],
    ['ps125i', 125, 11, 1],
  ] as [EngineId, number, number, number][]).filter(mine))('%s displaces %i cc at %d:1 with a %d primary ratio', (id, cc, compression, primary) => {
    const s = SPECS[id];
    expect(s.cylinders * s.vSwept * 1e6).toBeCloseTo(cc, 0);
    expect(cylVolume(s, 180) / cylVolume(s, 0)).toBeCloseTo(compression, 2);
    expect(s.primary).toBeCloseTo(primary, 3);
  });
  it.each(RATIOS.filter(mine))('%s has teeth that give the printed ratios', (id, ratios) => {
    // Honda rounds down as often as not.
    SPECS[id].ratios!.forEach((r, i) => expect(Math.abs(r - ratios[i]), `gear ${i + 1}`).toBeLessThan(0.0011));
  });
  it.each(AT_1MM.filter(mine))('%s opens and shuts its valves where the book says', (id, inOpens, inShuts, exOpens, exShuts) => {
    const { valves, lash } = SPECS[id];
    const cams = new Cams(valves);
    for (const deg of [inOpens, inShuts]) expect(cams.valveLift('in', deg, lash.in.nominal)).toBeCloseTo(1, 1);
    for (const deg of [exOpens, exShuts]) expect(cams.valveLift('ex', deg, lash.ex.nominal)).toBeCloseTo(1, 1);
  });
});

describe.each(EVERY)('%s', (id, spec: EngineSpec) => {
  describe.each(['in', 'ex'] as Side[])('%s cam', (side) => {
    const v = spec.valves[side];
    const cams = new Cams(spec.valves);
    it('reaches full lift at the centreline and is shut at firing TDC', () => {
      expect(cams.valveLift(side, v.centre, 0)).toBeCloseTo(v.lift + v.ramp - 0.1, 1);
      expect(cams.valveLift(side, 0, 0.1)).toBe(0);
    });
    // Rocker engines have round followers instead, and lobes worked out from the path of the roller.
    it.skipIf(spec.screws)('keeps the contact patch on the bucket', () => {
      expect(Math.max(...cams[side].dh)).toBeLessThan(v.bucketR + 0.6);
    });
    it.skipIf(spec.screws)('is convex, so a flat bucket can follow it', () => {
      const d = 0.5;
      for (let a = 0; a < 88; a += d) {
        const h2 = (cams.lift(side, a + d) - 2 * cams.lift(side, a) + cams.lift(side, a - d)) / (d * DEG) ** 2;
        expect(v.baseR + cams.lift(side, a) + h2).toBeGreaterThan(0);
      }
    });
  });

  const L = LAYOUTS[id as EngineId];
  it('fires every cylinder once, spread evenly along the crank', () => {
    expect(new Set(spec.fireAt).size).toBe(spec.cylinders);
    expect(spec.fireAt[0]).toBe(0);
    expect(L.CYL_Z.reduce((a, b) => a + b)).toBeCloseTo(0, 6);
  });
  it('never touches a piston with a valve', () => {
    const cams = new Cams(spec.valves);
    for (let deg = 0; deg < 720; deg += 1) {
      const down = (cylVolume(spec, deg) - spec.vClear) / spec.pistonArea * 1000;
      for (const side of ['in', 'ex'] as const) {
        // Straight-down reach of the lower edge of a tilted valve head, from where it sits closed.
        const reach = cams.valveLift(side, deg, 0) * Math.cos(L.VALVE_TILT);
        expect(L.SEAT.y - L.DECK + L.HEAD_Y + down - reach, `${side} at ${deg}°`).toBeGreaterThan(0);
      }
    }
  });
  it('has room for its bores, valves and crank', () => {
    for (let i = 0; i < spec.cylinders; i++) for (let j = 0; j < i; j++) {
      const gap = Math.abs(L.CYL_Z[i] - L.CYL_Z[j]);
      // Rods sharing a pin on a V only have to pass each other.
      expect(gap).toBeGreaterThan(spec.lean[i] === spec.lean[j] ? 2 * L.BORE_R + 4 : 15);
    }
    for (const side of ['in', 'ex'] as const) {
      if (spec.pair.length > 1) {
        expect(2 * L.VALVE_DZ[side]).toBeGreaterThan(spec.valves[side].dia * 1000);
        expect(L.VALVE_DZ[side]).toBeGreaterThanOrEqual(spec.valves[side].bucketR);
      }
      expect(Math.hypot(L.SEAT.x, L.VALVE_DZ[side]) + spec.valves[side].dia * 500).toBeLessThan(L.BORE_R);
    }
    expect(2 * L.SEAT.x).toBeGreaterThan((spec.valves.in.dia + spec.valves.ex.dia) * 500);
    // The skirt at the bottom of the stroke clears the counterweight turning under it.
    const skirt = L.ROD_L - L.CRANK_R - 26;
    expect(Math.hypot(skirt, L.BORE_R * Math.cos(0.85))).toBeGreaterThan(L.WEB_R);
  });

  describe.runIf(spec.gears)('gearbox and back end', () => {
    const gears = spec.gears!;
    // Only a scooter's `it` blocks skip: this body still runs for it.
    if (!gears) return;
    const plan = gearboxPlan(L, spec);
    const far = ([ax, ay]: P2, [bx, by]: P2) => Math.hypot(ax - bx, ay - by);
    const tip = (gear: number, side: 0 | 1) => plan.module(gear) * (gears[gear - 1][side] / 2 + 0.95);
    const biggest = (side: 0 | 1) => Math.max(...gears.map((_, i) => tip(i + 1, side)));

    it('fits its gears between shafts, rods, drum and walls', () => {
      expect(biggest(0)).toBeLessThan(plan.c - 11);
      expect(biggest(1)).toBeLessThan(plan.c - 13);
      for (const rod of Object.values(plan.rods)) {
        expect(far(rod, plan.output)).toBeGreaterThan(biggest(0) + 5.4);
        expect(far(rod, plan.input)).toBeGreaterThan(biggest(1) + 5.4);
        expect(far(rod, plan.drum)).toBeGreaterThan(19 + 5.4);
      }
      expect(far(plan.drum, plan.output)).toBeGreaterThan(biggest(0) + 19);
      const [left, right] = L.GEARBOX!.z;
      expect(plan.at[1][1]).toBeLessThan(right - 8);
      expect(plan.at[2][0]).toBeGreaterThan(left + 8);
    });
    it('fits all that inside the case', () => {
      const [{ upper, lower }] = L.SHELLS;
      const line = [...upper, ...lower];
      const clear = (p: P2) => Math.min(...line.slice(1).map((b, i) => {
        const a = line[i];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (far(a, b) ** 2 || 1)));
        return far(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }));
      expect(clear(plan.output)).toBeGreaterThan(biggest(0) + 6);
      expect(clear(plan.input)).toBeGreaterThan(biggest(1) + 6);
      expect(clear(plan.drum)).toBeGreaterThan(19 + 6);
      // Where the pedal's shaft comes through, below the chain and clear of the gears.
      const [x, y] = plan.spindle;
      const under = lower.findIndex(([q]) => q > x);
      const [a, b] = [lower[under - 1], lower[under]];
      expect(y).toBeGreaterThan(a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]));
      expect(clear(plan.spindle)).toBeGreaterThan(6 + 8);
      expect(far(plan.spindle, plan.output)).toBeGreaterThan(biggest(0) + 8);
      expect(far(plan.spindle, plan.rods.out)).toBeGreaterThan(6 + 9);
    });
    it('has pedals the feet can reach past the engine', () => {
      const { gear, brake } = toes(L, spec);
      const cover = L.RIGHT_OUTLINE.map(({ x, y, r }) => far(brake, [x, y]) - r);
      expect(Math.min(...cover)).toBeGreaterThan(10);
      expect(gear[1]).toBeLessThan(plan.output[1] - 60);
    });
    it('slides one piece at a time, far enough to lock and no further', () => {
      const forks = [34, 5, 6] as const;
      for (let gear = 1; gear <= 6; gear++) expect(forks.filter((f) => Math.abs(forkAt(f, gear - 1)) > 0.99)).toHaveLength(1);
      expect(forks.map((f) => Math.abs(forkAt(f, 0.5)))).toEqual([0, 0, 0]);
      // Halfway between two gears nothing may be locked.
      for (let d = 0; d < 5; d++) for (const f of forks) expect(Math.abs(forkAt(f, d + 0.5))).toBeLessThanOrEqual(Math.max(Math.abs(forkAt(f, d)), Math.abs(forkAt(f, d + 1))) / 2 + 1e-9);
      const { at, reach, dog } = plan;
      for (const gap of [at[1][0] - at[5][1], at[5][0] - at[4][1], at[3][0] - at[6][1], at[6][0] - at[2][1]]) {
        expect(gap).toBeGreaterThan(reach);
        expect(gap).toBeGreaterThan(dog);
        expect(reach + dog - gap).toBeGreaterThan(3);
      }
    });
    it('turns the input shaft until the dogs face their slots', () => {
      const dogs = dogsOf(spec);
      gears.forEach(([driven, driving], i) => {
        const [input, output] = [1.234 + i, -0.77 * i];
        const turned = input + dogs(i + 1, input, output);
        // The free gear is driven by its partner. First to fourth are on the output shaft, the others on the input shaft.
        const between = i < 4 ? (-turned * driving) / driven - output : (-output * driven) / driving - turned;
        const sixths = between / (Math.PI / 3);
        expect(sixths).toBeCloseTo(Math.round(sixths), 6);
      });
    });
    it('has a chain of the right length and a wheel that touches nothing', () => {
      const [[driven, driving]] = spec.final;
      const [ax, ay] = rearAxle(L, spec);
      const pitch = 15.875;
      const run = belt([{ x: plan.output[0], y: 0, r: chainR(driving, pitch) }, { x: ax, y: ay, r: chainR(driven, pitch) }], 0.02);
      const length = run.reduce((sum, p, i) => sum + far(p, run[(i + 1) % run.length]), 0);
      expect(length / pitch / spec.chain!.links).toBeCloseTo(1, 2);
      const R = spec.wheelR * 1000;
      expect(ay - R).toBeGreaterThan(-338);
      expect(ax + R).toBeLessThan(L.REAR.pivot[0] - 25);
      expect(-L.REAR.z - 12).toBeGreaterThan(spec.tyre[0] / 2 + 6);
    });
  });
});
