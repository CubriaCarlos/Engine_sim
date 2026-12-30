import { describe, expect, it } from 'vitest';
import { SPECS } from '../src/engines/specs';
import { diagnose } from '../src/sim/diagnose';
import { Engine } from '../src/sim/engine';
import type { EngineSpec } from '../src/sim/spec';
import { faultsOf } from '../src/sim/tune';
import { EVERY, on, run, warm as start, withFault as startWith } from './helpers';

const signs = (e: Engine) => diagnose(e).map((s) => s.text).join('\n');

it.runIf(on(SPECS.cb500))('balancer shows as shaking once it is revved', () => {
  const e = startWith('balancer');
  e.controls.throttle = 0.12;
  run(e, 3);
  expect(signs(e)).toMatch(/Shaking harder/);
});

it.runIf(on(SPECS.vfr800))('dead VTEC shows past the change-over', () => {
  const e = startWith('vtec', SPECS.vfr800);
  e.controls.throttle = 0.5;
  run(e, 3);
  expect(signs(e)).toMatch(/half its valves/);
});

describe.runIf(on(SPECS.ps125i))('belt drive', () => it.each([['linings', 3, /Clutch is slipping/], ['belt', 45, /run out of gearing/]] as const)('%s shows on the road', (id, seconds, text) => {
  const ride = (e: Engine) => {
    Object.assign(e.controls, { load: 'road', throttle: 1 });
    run(e, seconds);
    return signs(e);
  };
  expect(ride(startWith(id, SPECS.ps125i))).toMatch(text);
  expect(ride(start(undefined, SPECS.ps125i))).toBe('');
}));

describe.each(EVERY)('%s', (_, spec: EngineSpec) => {
  const [one, two, all] = [
    ['It is', 'It is', 'It is'],
    ['Cylinder 1 is', 'Cylinder 2 is', 'Both cylinders are'],
    ['Cylinders 1 and 3 are', 'Cylinder 2 is', 'All the cylinders are'],
  ][spec.cylinders >> 1];
  const warm = () => start(undefined, spec);
  const withFault = (id: string) => startWith(id, spec);

  describe('diagnosis', () => {
    it('has nothing to say about a healthy engine at idle or on the dyno', () => {
      const e = warm();
      expect(signs(e)).toBe('');
      Object.assign(e.controls, { throttle: 1, load: 'dyno', brake: 0.6 });
      run(e, 4);
      expect(signs(e)).toBe('');
    });

    it.each([
      ['looseValves', 'ticking'],
      ['sync', `${one} doing most of the work`],
      ['leanIdle', 'running lean'],
      ['rich', `${all} running rich`],
      ['injector', `${two} running lean`],
      ['sensor', `${all} running rich`],
      ['fuelPump', `${all} running lean`],
      ['boot', `${two} running lean`],
      ['rings', 'breather'],
      ['camChain', 'cam chain'],
      ['tightEx', spec.cylinders > 1 ? 'exhaust valve on cylinder 1 is not closing' : 'exhaust valve is not closing'],
    ].filter(([id]) => faultsOf(spec).some(([has]) => has === id)))('%s shows at idle', (id, text) => {
      // Most of a second, not one instant: a lean engine hunts, and at the bottom of a swing it is too slow to judge.
      const e = withFault(id);
      let seen = 0;
      for (let i = 0; i < 60; i++) {
        run(e, 1 / 60);
        if (signs(e).includes(text)) seen++;
      }
      expect(seen, signs(e)).toBeGreaterThan(30);
    });

    it.runIf(spec.clutch)('slipping clutch shows under load', () => {
      const e = withFault('slip');
      Object.assign(e.controls, { throttle: 1, load: 'dyno', brake: 1.2 });
      run(e, 4);
      expect(signs(e)).toMatch(/Clutch is slipping/);
    });
  });

  describe('turning it by hand', () => {
    it('stays where it is put, even on compression', () => {
      const e = new Engine(spec);
      for (let i = 0; i < 180; i++) {
        e.bar(4);
        e.advanceTime(1 / 60);
        expect(e.omega).toBe(0);
      }
    });
    it('turns over but never fires without the ignition parts', () => {
      const e = new Engine(spec);
      e.preheat();
      e.fitted.spark = false;
      e.controls.starter = true;
      run(e, 2);
      expect(e.rpm).toBeGreaterThan(150);
      expect(e.running).toBe(false);
    });
  });

  it('says so when the back brake does nothing', () => {
    const e = warm();
    e.controls.stop = 1;
    run(e, 0.2);
    expect(signs(e)).not.toMatch(/brake/);
    e.fitted.rearBrake = false;
    expect(signs(e)).toMatch(/The back brake does nothing/);
  });
  it('gives every fault away somewhere', () => {
    // These need load, time or revs, and have tests of their own.
    const later = ['slip', 'thermostat', 'balancer', 'vtec', 'linings', 'belt'];
    for (const [id] of faultsOf(spec)) if (!later.includes(id)) expect(signs(withFault(id)), id).not.toBe('');
  });
});
