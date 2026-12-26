import { describe, expect, it } from 'vitest';
import type { EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import type { EngineSpec } from '../src/sim/spec';
import { average, crank, EVERY, run, warm } from './helpers';

/** Published peak power in kW and its speed, how far off each may be, and brake settings that straddle the peak. */
const DYNO: Record<EngineId, { kw: [number, number]; rpm: [number, number]; brakes: number[] }> = {
  cb500: { kw: [37, 45], rpm: [8500, 10400], brakes: [0.75, 0.6, 0.5, 0.42] },
  cbr600f3: { kw: [68, 78], rpm: [11300, 13000], brakes: [0.5, 0.42, 0.36, 0.32] },
  vtr1000f: { kw: [76, 85], rpm: [8300, 9700], brakes: [0.8, 0.7, 0.65, 0.6] },
  vfr800: { kw: [76, 85], rpm: [9500, 11500], brakes: [0.9, 0.72, 0.6, 0.55] },
  ps125i: { kw: [9, 11], rpm: [8300, 9700], brakes: [0.5, 0.4, 0.35, 0.3] },
};

describe.each(EVERY)('%s', (id, spec: EngineSpec) => {
  const jets = spec.jets !== undefined;
  describe('starting', () => {
    it.runIf(jets)('will not start cold without choke', () => {
      const e = new Engine(spec);
      crank(e, 4);
      expect(e.running).toBe(false);
      expect(e.cyl[0].afr).toBeGreaterThan(18);
    });
    it(jets ? 'starts cold with choke' : 'starts cold by itself', () => {
      const e = new Engine(spec);
      if (jets) e.controls.choke = 1;
      expect(crank(e)).toBeLessThan(2.5);
      run(e, 2);
      expect(e.running).toBe(true);
    });
    it.runIf(jets)('floods if the choke stays on once warm', () => {
      const e = warm(undefined, spec);
      e.controls.choke = 1;
      run(e, 4);
      expect(Math.min(e.cyl[0].afr, 14.7)).toBeLessThan(9);
    });
    it('leaves the starter motor behind once it fires', () => {
      const e = warm(undefined, spec);
      e.controls.starter = true;
      run(e, 1);
      expect(e.omega).toBeGreaterThan(1.5 * spec.starter.free);
      expect(e.starterSpin).toBeLessThanOrEqual(spec.starter.free);
    });
    it('does nothing with the kill switch off', () => {
      const e = new Engine(spec);
      e.preheat();
      e.controls.ignition = false;
      crank(e, 2);
      expect(e.running).toBe(false);
    });
  });

  describe('stock tune', () => {
    it('idles in its range without misfiring', () => {
      const e = warm(undefined, spec);
      const rpm = average(e, 4, (x) => x.rpm);
      expect(Math.abs(rpm - spec.idle.target)).toBeLessThan(spec.idle.tol);
      expect(e.cyl.reduce((sum, c) => sum + c.misfire, 0)).toBeLessThan(0.06);
    });
    it('makes roughly the published power, near the published revs', () => {
      const want = DYNO[id as EngineId];
      let best = { kw: 0, rpm: 0 };
      for (const brake of want.brakes) {
        const e = warm(undefined, spec);
        e.controls.throttle = 1;
        e.controls.load = 'dyno';
        e.controls.brake = brake;
        run(e, 3);
        const kw = average(e, 1, (x) => x.power) / 1000;
        if (kw > best.kw) best = { kw, rpm: e.rpm };
      }
      expect(best.kw).toBeGreaterThan(want.kw[0]);
      expect(best.kw).toBeLessThan(want.kw[1]);
      expect(best.rpm).toBeGreaterThan(want.rpm[0]);
      expect(best.rpm).toBeLessThan(want.rpm[1]);
    });
    it('is held by the rev limiter', () => {
      const e = warm(undefined, spec);
      e.controls.throttle = 1;
      run(e, 3);
      expect(e.rpm).toBeGreaterThan(spec.redline);
      expect(e.rpm).toBeLessThan(spec.revLimit + 600);
    });
    it('drops a cylinder when its plug is out', () => {
      const e = warm(undefined, spec);
      e.fitted.plug[spec.cylinders > 1 ? 1 : 0] = false;
      e.controls.throttle = 0.2;
      run(e, 3);
      if (spec.cylinders === 1) return expect(e.running).toBe(false);
      expect(e.cyl[1].misfire).toBeGreaterThan(0.8);
      expect(e.cyl[0].misfire).toBeLessThan(0.2);
    });
  });

  describe('cooling', () => {
    it('settles between thermostat and fan temperatures at idle', () => {
      const e = warm(undefined, spec);
      e.thermalSpeed = 40;
      run(e, 40);
      expect(e.tCool - 273).toBeGreaterThan(75);
      expect(e.tCool - 273).toBeLessThan(108);
    });
    it('overheats with the thermostat stuck shut', () => {
      const e = warm((t) => (t.thermostat = 'closed'), spec);
      e.thermalSpeed = 40;
      run(e, 40);
      expect(e.tCool - 273).toBeGreaterThan(110);
      expect(e.tRad - 273).toBeLessThan(60);
    });
  });
});
