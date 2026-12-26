import { describe, expect, it } from 'vitest';
import { CB500 } from '../src/engines/cb500/spec';
import { PS125I } from '../src/engines/ps125i/spec';
import { VFR800 } from '../src/engines/vfr800/spec';
import { Engine } from '../src/sim/engine';
import type { EngineSpec } from '../src/sim/spec';
import { FAULTS, faultsOf } from '../src/sim/tune';
import { average, EVERY, on, run, warm as start, withFault as startWith } from './helpers';

const shakeAt = (e: Engine, throttle: number): number => {
  e.controls.throttle = throttle;
  run(e, 3);
  return average(e, 3, (x) => x.shake);
};

describe('balancer', () => {
  it.runIf(on(CB500))('a mistimed balancer shakes the engine at revs', () => {
    expect(shakeAt(startWith('balancer'), 0.2)).toBeGreaterThan(1.6 * shakeAt(start(), 0.2));
  });
  it('is only offered on engines that have one', () => {
    for (const [, spec] of EVERY) expect(faultsOf(spec).some(([id]) => id === 'balancer')).toBe(spec === CB500);
  });
});

describe.runIf(on(VFR800))('vtec', () => {
  const at = (e: Engine, brake: number) => {
    Object.assign(e.controls, { throttle: 1, load: 'dyno', brake });
    run(e, 4);
    return { rpm: average(e, 1, (x) => x.rpm), kw: average(e, 1, (x) => x.power) / 1000 };
  };
  it('brings in the other valves above the change-over and drops them below it', () => {
    const e = start(undefined, VFR800);
    expect(e.allValves).toBe(false);
    e.controls.throttle = 0.5;
    run(e, 2);
    expect(e.rpm).toBeGreaterThan(VFR800.vtec!.on);
    expect(e.allValves).toBe(true);
    e.controls.throttle = 0;
    run(e, 5);
    expect(e.allValves).toBe(false);
  });
  it('is gutless at the top when the solenoid is dead', () => {
    const dead = at(startWith('vtec', VFR800), 0.6);
    expect(dead.kw).toBeLessThan(0.85 * at(start(undefined, VFR800), 0.6).kw);
  });
});

describe.runIf(on(PS125I))('belt drive', () => {
  /** Flat out from a standstill: speed after 3 s, then at the end, km/h, and the revs it gets there with. */
  const ride = (e: Engine) => {
    Object.assign(e.controls, { load: 'road', throttle: 1 });
    run(e, 3);
    const away = e.roadSpeed * 3.6;
    run(e, 40);
    return { away, top: e.roadSpeed * 3.6, rpm: e.rpm };
  };
  it('stands still at idle on the road, without stalling', () => {
    const e = start(undefined, PS125I);
    e.controls.load = 'road';
    run(e, 5);
    expect(e.running).toBe(true);
    expect(e.roadSpeed * 3.6).toBeLessThan(1);
  });
  it('changes up by itself and tops out near 100', () => {
    const e = start(undefined, PS125I);
    expect(e.ratio).toBeCloseTo(PS125I.cvt!.low, 1);
    const { top } = ride(e);
    expect(top).toBeGreaterThan(88);
    expect(top).toBeLessThan(108);
    expect(e.ratio).toBeLessThan(1.1);
  });
  it('is slower away with worn linings', () => {
    expect(ride(startWith('linings', PS125I)).away).toBeLessThan(0.85 * ride(start(undefined, PS125I)).away);
  });
  it('screams and goes no faster with a worn belt', () => {
    const worn = ride(startWith('belt', PS125I));
    const healthy = ride(start(undefined, PS125I));
    expect(worn.top).toBeLessThan(healthy.top - 10);
    expect(worn.rpm).toBeGreaterThan(healthy.rpm + 300);
  });
});

describe.each(EVERY)('%s', (_, spec: EngineSpec) => {
  const single = spec.cylinders === 1;
  const warm = (edit?: Parameters<typeof start>[0]) => start(edit, spec);
  const withFault = (id: string) => startWith(id, spec);

  describe('faults are felt', () => {
    it.skipIf(single)('unsynchronised throttles shake it at idle', () => {
      expect(shakeAt(withFault('sync'), 0)).toBeGreaterThan(1.3 * shakeAt(warm(), 0));
    });
    it('tight exhaust valves lose compression only when hot', () => {
      const e = new Engine(spec);
      FAULTS.tightEx.apply(e.tune, spec);
      expect(e.hotLash(0, 'ex', 0)).toBeGreaterThan(0);
      e.preheat();
      expect(e.hotLash(0, 'ex', 0)).toBeLessThan(0);
    });
    it('loose valves tick louder', () => {
      const a = warm();
      const b = withFault('looseValves');
      expect(b.tick(0, 'ex', 0) / b.omega).toBeGreaterThan(1.8 * (a.tick(0, 'ex', 0) / a.omega));
    });
    it('a split boot leans out only its own cylinder', () => {
      const e = withFault('boot');
      const healthy = warm().cyl[0].afr;
      run(e, 3);
      expect(e.cyl[single ? 0 : 1].afr).toBeGreaterThan(healthy + 3);
      if (!single) expect(e.cyl[0].afr).toBeLessThan(healthy + 1);
    });
    it.runIf(spec.injection)('a blocked injector leans out only its own cylinder', () => {
      const e = withFault('injector');
      const [first, victim = first] = e.cyl;
      expect(victim.afr).toBeGreaterThan(16.2);
      if (!single) expect(first.afr).toBeLessThan(14.5);
    });
    it.runIf(spec.injection)('a tired fuel pump leans out all of them', () => {
      const healthy = warm().cyl[0].afr;
      for (const c of withFault('fuelPump').cyl) expect(c.afr).toBeGreaterThan(healthy + 1.5);
    });
    it.runIf(spec.injection)('a coolant sensor stuck at cold makes it smoke', () => {
      const e = withFault('sensor');
      run(e, 5);
      expect(e.cyl[0].afr).toBeLessThan(10.9);
      expect(e.smoke).toBeGreaterThan(0.1);
    });
    it.runIf(spec.jets)('lean pilot screws misfire at idle but clear up on the main jet', () => {
      const e = withFault('leanIdle');
      const idle = average(e, 3, (x) => x.cyl[0].misfire + x.cyl[1].misfire);
      e.controls.throttle = 1;
      e.controls.load = 'dyno';
      run(e, 3);
      expect(idle).toBeGreaterThan(0.05);
      expect(e.cyl[1].misfire).toBeLessThan(0.02);
    });
    it.runIf(spec.jets)('a rich tune smokes', () => {
      const e = withFault('rich');
      e.controls.throttle = 1;
      e.controls.load = 'dyno';
      run(e, 5);
      expect(e.smoke).toBeGreaterThan(0.1);
      expect(warm().smoke).toBeLessThan(0.02);
    });
  });

  describe.runIf(spec.clutch)('clutch', () => {
    const dyno = (e: Engine) => {
      e.controls.throttle = 1;
      e.controls.load = 'dyno';
      e.controls.brake = 0.8;
      run(e, 3);
      return e;
    };
    it('locks solid under full torque when healthy', () => {
      const e = dyno(warm());
      expect(Math.abs(e.omega / spec.primary - e.shaft)).toBeLessThan(1.5);
    });
    it('slips and heats up when worn with no free play', () => {
      const e = dyno(withFault('slip'));
      const healthy = dyno(warm());
      run(e, 4);
      run(healthy, 4);
      expect(e.omega / spec.primary - e.shaft).toBeGreaterThan(10);
      expect(e.clutchTemp).toBeGreaterThan(healthy.clutchTemp + 15);
    });
    it('disconnects the shaft when pulled', () => {
      const e = warm();
      e.controls.clutch = 1;
      run(e, 6);
      expect(e.shaft).toBeLessThan((0.5 * e.omega) / spec.primary);
    });
    it.skipIf(spec.clutch?.hydraulic)('does not fully release with a slack cable', () => {
      const e = warm((t) => (t.freePlay = 48));
      e.controls.clutch = 1;
      run(e, 2);
      expect(e.clutchCapacity).toBeGreaterThan(5);
    });
    it('stalls the engine when dumped in gear at idle', () => {
      const e = warm();
      e.controls.clutch = 1;
      run(e, 3);
      Object.assign(e.controls, { load: 'road', gear: 1 });
      run(e, 0.5);
      e.controls.clutch = 0;
      run(e, 2);
      expect(e.running).toBe(false);
    });
  });
});
