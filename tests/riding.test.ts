import { describe, expect, it } from 'vitest';
import type { EngineId } from '../src/engines/specs';
import { diagnose } from '../src/sim/diagnose';
import type { Engine } from '../src/sim/engine';
import { Rider, type Hands } from '../src/sim/rider';
import type { EngineSpec } from '../src/sim/spec';
import { crank, EVERY, warm } from './helpers';

/** Top speed in road tests, km/h. None found for the scooter. */
const TOP: Record<EngineId, [number, number] | null> = { cb500: [180, 194], cbr600f3: [228, 242], cbf600n: [193, 207], vtr1000f: [238, 252], vfr800: [232, 246], ps125i: null };

const kmh = (e: Engine) => e.roadSpeed * 3.6;

/** A warm engine in its bike, on the road, with someone on it. */
function mount(spec: EngineSpec) {
  const e = warm(undefined, spec);
  e.controls.load = 'road';
  const said: string[] = [];
  const rider = new Rider(e, (why) => said.push(why));
  const hands: Hands = { throttle: 0, clutch: 0 };
  const ride = (seconds: number, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      rider.step(1 / 60, hands);
      e.advanceTime(1 / 60);
      each();
    }
  };
  return { e, rider, hands, said, ride };
}

/** Skips the run-up: puts it at a speed in a gear, all turning together. */
function rolling(spec: EngineSpec, gear: number, speed: number) {
  const m = mount(spec);
  const { e } = m;
  m.rider.goal = e.controls.gear = e.gear = gear;
  e.roadSpeed = speed / 3.6;
  e.shaft = e.roadSpeed * e.gearing(gear);
  e.omega = e.shaft * e.ratio;
  return m;
}

/** The same with the wheel in the air. */
function onStand(spec: EngineSpec) {
  const m = mount(spec);
  m.rider.moveTo('free');
  return m;
}

describe.each(EVERY)('%s', (id, spec: EngineSpec) => {
  const gears = spec.gears?.length ?? 0;

  describe.runIf(gears)('on the stand', () => {
    it('goes up through the gears at idle, each turning the wheel faster', () => {
      const { e, rider, ride } = onStand(spec);
      const signs = new Set<string>();
      const listen = () => diagnose(e).forEach((s) => signs.add(s.text));
      ride(1, listen);
      expect(kmh(e)).toBe(0);
      rider.shift(-1);
      let last = 2;
      for (let g = 1; g <= gears; g++) {
        ride(3, listen);
        expect(e.gear).toBe(g);
        expect(e.running).toBe(true);
        expect(kmh(e)).toBeGreaterThan(last);
        last = kmh(e);
        rider.shift(1);
      }
      expect([...signs]).toEqual([]);
    });
    it('lets the wheel run on in neutral, and the brake stop it', () => {
      const { e, rider, hands, ride } = onStand(spec);
      rider.goal = 3;
      ride(2);
      hands.throttle = 0.3;
      ride(2);
      hands.throttle = 0;
      rider.goal = 0;
      ride(0.5);
      expect(e.gear).toBe(0);
      const free = kmh(e);
      expect(free).toBeGreaterThan(20);
      ride(0.5);
      expect(kmh(e)).toBeGreaterThan(0.6 * free);
      e.controls.stop = 1;
      ride(0.5);
      expect(kmh(e)).toBeCloseTo(0, 1);
      expect(e.running).toBe(true);
    });
    it('stalls if the brake stops the wheel in gear', () => {
      const { e, rider, ride } = onStand(spec);
      rider.shift(-1);
      ride(2);
      e.controls.stop = 1;
      ride(2);
      expect(e.running).toBe(false);
    });
    it('is put down on the road standing still and in neutral', () => {
      const { e, rider, ride } = onStand(spec);
      rider.goal = 2;
      ride(3);
      rider.moveTo('road');
      ride(1);
      expect([e.gear, Math.round(kmh(e)), e.running]).toEqual([0, 0, true]);
    });
    it('stays in neutral on the dyno', () => {
      const { e, rider, ride } = onStand(spec);
      rider.moveTo('dyno');
      rider.goal = 2;
      ride(1);
      expect(e.gear).toBe(0);
    });
    it('keeps the gear it is in when the pedal is off', () => {
      const { e, rider, said, ride } = onStand(spec);
      rider.shift(-1);
      ride(1);
      e.fitted.gearPedal = false;
      rider.shift(1);
      ride(1);
      expect(e.gear).toBe(1);
      expect(said.join()).toMatch(/pedal is off/);
    });
    it('moves the pedal the way the foot goes, and lets it spring back', () => {
      const { e, rider, ride } = onStand(spec);
      for (const dir of [-1, 1] as const) {
        let far = 0;
        rider.shift(dir);
        ride(1, () => (far = dir * Math.max(dir * far, dir * e.controls.foot)));
        expect(far).toBe(dir);
        expect(e.controls.foot).toBe(0);
      }
    });
  });

  describe.runIf(gears)('gearbox', () => {
    it('pulls away and goes up through every gear with nothing to complain about', () => {
      const { e, rider, hands, ride } = mount(spec);
      const signs = new Set<string>();
      const listen = () => diagnose(e).forEach((s) => signs.add(s.text));
      rider.shift(-1);
      ride(1, listen);
      expect(e.gear).toBe(1);
      expect(e.running).toBe(true);
      expect(kmh(e)).toBeLessThan(1);
      hands.throttle = 0.8;
      let last = 0;
      for (let g = 1; g <= gears; g++) {
        for (let t = 0; t < 4 && e.rpm < 0.85 * spec.redline; t += 0.1) ride(0.1, listen);
        expect(e.gear).toBe(g);
        expect(kmh(e)).toBeGreaterThan(last);
        last = kmh(e);
        rider.shift(1);
        ride(0.6, listen);
      }
      expect(e.running).toBe(true);
      expect([...signs]).toEqual([]);
    });
    it('is one down, five up', () => {
      const { e, rider, ride } = rolling(spec, 0, 50);
      rider.shift(1);
      ride(1);
      expect(e.gear).toBe(2);
      rider.shift(-1);
      ride(1);
      expect(e.gear).toBe(1);
      rider.goal = 0;
      ride(1);
      expect(e.gear).toBe(0);
    });
    it('drops the revs by the step between the gears', () => {
      const { e, rider, hands, ride } = rolling(spec, 3, 100);
      hands.throttle = 0.3;
      ride(1);
      const before = e.rpm / e.roadSpeed;
      rider.shift(1);
      ride(1.5);
      expect(e.rpm / e.roadSpeed / before).toBeCloseTo(spec.ratios![3] / spec.ratios![2], 1);
    });
    it('will not be bullied into a gear that is too low', () => {
      const { e, rider, said, ride } = rolling(spec, gears, 150);
      rider.goal = 1;
      ride(3);
      expect(e.gear).toBeGreaterThan(1);
      expect(e.rpm).toBeLessThan(1.1 * spec.revLimit);
      expect(said.join()).toMatch(/Too fast for gear/);
    });
    it('coasts in neutral with the engine at idle', () => {
      const { e, rider, ride } = rolling(spec, 4, 100);
      rider.goal = 0;
      ride(4);
      expect(e.gear).toBe(0);
      expect(kmh(e)).toBeGreaterThan(70);
      expect(e.rpm).toBeLessThan(2 * spec.idle.target);
      rider.shift(1);
      ride(1);
      expect(e.gear).toBeGreaterThan(1);
      expect(e.rpm).toBeLessThan(spec.redline);
    });
    it('stalls if you brake to a stop in gear, and not with the lever in', () => {
      for (const clutch of [0, 1]) {
        const { e, hands, ride } = rolling(spec, 2, 40);
        hands.clutch = clutch;
        ride(0.5);
        e.controls.stop = 0.7;
        ride(4);
        expect(kmh(e)).toBeCloseTo(0, 0);
        expect(e.running).toBe(clutch === 1);
      }
    });
    it('cranks in gear only with the lever in', () => {
      const { e, rider, hands, ride } = mount(spec);
      e.controls.ignition = false;
      ride(3);
      e.controls.ignition = true;
      rider.goal = e.controls.gear = 1;
      ride(0.1);
      crank(e, 1);
      expect(e.running).toBe(false);
      hands.clutch = 1;
      ride(0.5);
      crank(e, 3);
      expect(e.running).toBe(true);
    });
    it('can be bump started', () => {
      const { e, hands, ride } = rolling(spec, 2, 25);
      hands.clutch = e.controls.clutch = 1;
      e.controls.ignition = false;
      ride(2);
      expect(e.omega).toBe(0);
      e.controls.ignition = true;
      hands.throttle = 0.1;
      hands.clutch = 0;
      ride(2);
      expect(e.running).toBe(true);
    });
    it('turns the output shaft in step with the road', () => {
      const { e, hands, ride } = rolling(spec, 3, 80);
      hands.throttle = 0.2;
      ride(1);
      const wheel = () => e.output / spec.finalDrive * spec.wheelR;
      expect(wheel() / e.roadSpeed).toBeCloseTo(1, 1);
      e.controls.gear = e.gear = 0;
      ride(0.2);
      expect(wheel() / e.roadSpeed).toBeCloseTo(1, 6);
    });
    it('goes nowhere with the chain off', () => {
      const { e, rider, hands, ride } = mount(spec);
      e.fitted.drive = false;
      rider.shift(-1);
      hands.throttle = 0.3;
      ride(2);
      expect(kmh(e)).toBeLessThan(1);
      expect(e.running).toBe(true);
      expect(diagnose(e).map((s) => s.text).join()).toMatch(/Nothing turns the back wheel/);
    });
    it('reaches the top speed of road tests', () => {
      const [low, high] = TOP[id as EngineId]!;
      const { e, hands, ride } = rolling(spec, gears, (low + high) / 2);
      hands.throttle = e.controls.throttle = 1;
      ride(14);
      expect(kmh(e)).toBeGreaterThan(low);
      expect(kmh(e)).toBeLessThan(high);
    });
  });

  it('has brakes', () => {
    const { e, ride } = rolling(spec, spec.cvt ? 1 : 0, 60);
    e.controls.stop = 1;
    ride(2.5);
    expect(kmh(e)).toBeCloseTo(0, 0);
    ride(1);
    expect(kmh(e)).toBeCloseTo(0, 0);
  });
  it('stops on the front brake alone, only later', () => {
    const [all, front] = [true, false].map((rearBrake) => {
      const { e, ride } = rolling(spec, spec.cvt ? 1 : 0, 60);
      e.fitted.rearBrake = rearBrake;
      e.controls.stop = 1;
      let t = 0;
      ride(5, () => (t += kmh(e) > 1 ? 1 / 60 : 0));
      return t;
    });
    expect(front / all).toBeGreaterThan(1.2);
    expect(front / all).toBeLessThan(1.7);
  });
  it.runIf(spec.cvt)('spins its wheel on the stand once the clutch bites, and brakes it', () => {
    const { e, hands, ride } = onStand(spec);
    ride(1);
    expect(kmh(e)).toBeLessThan(1);
    hands.throttle = 0.4;
    ride(3);
    expect(kmh(e)).toBeGreaterThan(20);
    hands.throttle = 0;
    e.controls.stop = 1;
    ride(3);
    expect(kmh(e)).toBeCloseTo(0, 0);
    expect(e.running).toBe(true);
  });
  it.runIf(spec.cvt)('has no gears to change', () => {
    const { e, rider, hands, ride } = mount(spec);
    rider.shift(1);
    hands.throttle = 1;
    ride(3);
    expect(kmh(e)).toBeGreaterThan(25);
  });
});
