import { cylName, type EngineSpec, type Side } from '../sim/spec';
import type { Tune } from '../sim/tune';

export interface Adjuster {
  label: string;
  /** Part it acts on, lit up while you handle it. */
  part: string;
  min: number;
  max: number;
  step: number;
  get: (t: Tune) => number;
  set: (t: Tune, v: number) => void;
  show: (v: number) => string;
  /** Named positions instead of a number. */
  options?: string[];
}
export interface AdjusterGroup { label: string; view: string; note: string; items: Adjuster[] }

const pct = (v: number) => `${Math.round(v * 100)}%`;
const signed = (v: number, digits = 0) => (Math.abs(v) < 1e-9 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`);

type NumberKey = { [K in keyof Tune]: Tune[K] extends number ? K : never }[keyof Tune];
type EachKey = { [K in keyof Tune]: Tune[K] extends number[] ? K : never }[keyof Tune];
type Scale = Pick<Adjuster, 'min' | 'max' | 'step' | 'show'>;

const one = (key: NumberKey, label: string, part: string, s: Scale): Adjuster =>
  ({ label, part, ...s, get: (t) => t[key], set: (t, v) => (t[key] = v) });
/** A thickness that shrinks from `fresh` as the tune's wear figure grows by `per` for each mm lost. */
const wearing = (key: NumberKey, label: string, part: string, fresh: number, least: number, per = 1): Adjuster =>
  ({ label, part, min: least, max: fresh, step: 0.1, show: (v) => `${v.toFixed(1)} mm`, get: (t) => fresh - t[key] / per, set: (t, v) => (t[key] = (fresh - v) * per) });
/** One of a few named states. The first is the healthy one. */
const state = <K extends 'thermostat' | 'coolantSensor' | 'vtec'>(key: K, label: string, part: string, names: [Tune[K], string][]): Adjuster =>
  ({ label, part, min: 0, max: names.length - 1, step: 1, options: names.map(([, n]) => n), show: String,
    get: (t) => names.findIndex(([v]) => v === t[key]), set: (t, v) => (t[key] = names[v][0]) });

/** Everything that can be set on a given engine. */
export function adjusters(spec: EngineSpec): Record<string, AdjusterGroup> {
  const { fireAt, teeth, est, jets: carbs, injection, clutch, cvt, vtec } = spec;
  const each = (key: EachKey, label: string, part: string, s: Scale): Adjuster[] =>
    fireAt.map((_, i) => ({ label: fireAt.length > 1 ? `${label}, ${cylName(spec, i)}` : label, part, ...s, get: (t) => t[key][i], set: (t, v) => (t[key][i] = v) }));
  /** Jets either side of the standard one. */
  const jets = (std: number, down: number, up: number) => ({ min: std - down, max: std + up, show: (v: number) => `#${v}` });
  const idle = one('idleScrew', 'Idle speed screw', 'carbs', { min: 0, max: 7, step: 0.25, show: (v) => `${v.toFixed(2)} turns` });
  const sync = (what: string) => each('sync', 'Sync', 'carbs', { min: -2, max: 2, step: 0.1, show: (v) => `${signed(v, 1)}°` }).flatMap((a, i) => (i ? [{ ...a, label: `Sync, ${what} ${i + 1} against 1` }] : []));
  return {
    ...(carbs && { mixture: {
      label: 'Carburettors', view: 'carbs',
      note: `Pilot circuit feeds idle, needle the middle, main jet the top.${est?.includes('carbs') ? ' Standard pilot screw, clip and float settings are estimated.' : ''}`,
      items: [
        idle,
        ...each('pilotTurns', 'Pilot screw', 'carbs', { min: 0, max: 5, step: 0.125, show: (v) => `${v.toFixed(3).replace(/0$/, '')} turns` }),
        one('slowJet', 'Slow jet', 'carbGuts', { ...jets(carbs.slowJet, 6, 10), step: 1 }),
        one('clip', 'Needle clip, from the top', 'carbGuts', { min: 1, max: 5, step: 1, show: (v) => `groove ${v}` }),
        one('mainJet', 'Main jet', 'carbGuts', { ...jets(carbs.mainJet, 24, 48), step: 2 }),
        one('floatLevel', 'Float height', 'floatBowls', { min: 3.7, max: 22.7, step: 0.5, show: (v) => `${v.toFixed(1)} mm` }),
        ...sync('carb'),
      ],
    } }),
    ...(injection && { injection: {
      label: 'Fuel injection', view: 'carbs',
      note: `The computer decides how long each injector stays open. It cannot tell when one gives short measure.${est?.includes('pressure') ? ' Standard fuel pressure is estimated.' : ''}`,
      items: [
        idle,
        one('fuelPressure', 'Fuel pressure', 'injectors', { min: 0.4, max: 1.4, step: 0.02, show: (v) => `${Math.round(v * injection.pressure)} kPa` }),
        ...each('injector', 'Injector blocked', 'injectors', { min: 0, max: 0.9, step: 0.04, show: pct }),
        state('coolantSensor', 'Coolant sensor', 'thermostat', [['ok', 'Working'], ['cold', 'Stuck at cold']]),
        ...sync('throttle body'),
      ],
    } }),
    ...(vtec && { vtec: {
      label: 'VTEC', view: 'valves',
      note: `One intake and one exhaust valve per cylinder rest until ${vtec.on.toLocaleString('en')} rpm. Oil pressure then pushes a pin across and they join in.`,
      items: [state('vtec', 'Second pair of valves', 'valves', [['ok', 'Working'], ['off', 'Never open'], ['on', 'Always open']])],
    } }),
    air: {
      label: 'Air leaks and filter', view: 'carbs',
      note: 'Air that sneaks in unmeasured, or cannot get in at all.',
      items: [
        one('filterClog', 'Filter blocked', 'filter', { min: 0, max: 1, step: 0.05, show: pct }),
        ...each('bootLeak', 'Split in boot', 'boots', { min: 0, max: 4, step: 0.1, show: (v) => `${v.toFixed(1)} mm²` }),
      ],
    },
    chain: {
      label: 'Cam chain', view: 'valves',
      note: 'The valve springs push the cams ahead of their chain twice or more per cycle. A tired tensioner lets it go slack, and it snaps tight again.',
      items: [one('chainWear', 'Tensioner wear', 'tensioner', { min: 0, max: 1, step: 0.05, show: pct })],
    },
    bottom: {
      label: teeth.balancer ? 'Ignition, rings and balancer' : 'Ignition and rings', view: 'bottom',
      note: 'Timing shifts the spark against the standard curve. Retarded is negative.',
      items: [
        one('timing', 'Ignition timing', cvt ? 'rotor' : 'pulseRotor', { min: -16, max: 16, step: 1, show: (v) => `${signed(v)}°` }),
        ...each('blowby', 'Ring leakage', 'pistons', { min: 0, max: 4, step: 0.1, show: (v) => `${v.toFixed(1)} mm²` }),
        ...(teeth.balancer ? [one('balancerTeeth', 'Balancer timing', 'balancer', { min: -19, max: 19, step: 1, show: (v) => (v ? `${signed(v)} ${Math.abs(v) === 1 ? 'tooth' : 'teeth'}` : 'on the mark') })] : []),
      ],
    },
    ...(clutch && { clutch: {
      label: 'Clutch', view: 'clutch',
      note: clutch.hydraulic ? 'Fluid works it, and takes up the wear by itself. There is no free play to set.' : 'No free play at the lever means it never quite closes.',
      items: [
        ...(clutch.hydraulic ? [] : [one('freePlay', 'Lever free play', 'rightCover', { min: -10, max: 40, step: 1, show: (v) => `${v} mm`.replace('-', '−') })]),
        one('plateWear', 'Plate wear', 'plates', { min: 0, max: 0.8, step: 0.02, show: (v) => `${v.toFixed(2)} mm` }),
        one('springs', 'Spring strength', 'lifterPlate', { min: 0.4, max: 1.3, step: 0.05, show: pct }),
      ],
    } }),
    ...(cvt && { drive: {
      label: 'Belt drive and clutch', view: 'clutch',
      note: 'Lighter rollers hold higher revs, heavier ones change up sooner. Try it on the road.',
      items: [
        one('rollers', 'Roller weight', 'variator', { min: 0.6, max: 1.5, step: 0.05, show: pct }),
        wearing('beltWear', 'Belt width', 'belt', cvt.belt[0], cvt.belt[1], 1 / (cvt.belt[0] - cvt.belt[1])),
        wearing('plateWear', 'Clutch lining', 'clutchShoes', cvt.lining, 1),
        one('springs', 'Clutch shoe springs', 'clutchShoes', { min: 0.5, max: 1.6, step: 0.05, show: pct }),
      ],
    } }),
    cooling: {
      label: 'Cooling', view: 'cooling',
      note: 'Leave it idling with no fan and see how long it takes.',
      items: [
        one('coolant', 'Coolant level', 'radiator', { min: 0, max: 1, step: 0.05, show: pct }),
        state('thermostat', 'Thermostat', 'thermostat', [['ok', 'Working'], ['closed', 'Stuck shut'], ['open', 'Stuck open']]),
        { label: 'Fan', part: 'fan', min: 0, max: 1, step: 1, options: ['Unplugged', 'Connected'], show: String,
          get: (t) => Number(t.fan), set: (t, v) => (t.fan = v === 1) },
      ],
    },
  };
}

export type LashAdjuster = Adjuster & { c: number; side: Side; k: number };
export const lashAdjusters = ({ fireAt, shimStep, pair }: EngineSpec): LashAdjuster[] => fireAt.flatMap((_, c) =>
  (['in', 'ex'] as const).flatMap((side) =>
    pair.map((k) => ({
      c, side, k,
      label: `${side === 'in' ? 'Intake' : 'Exhaust'} valve${pair.length > 1 ? ` ${k + 1}` : ''}${fireAt.length > 1 ? `, cylinder ${c + 1}` : ''}`,
      part: 'valves', min: 0, max: 0.7, step: shimStep,
      get: (t: Tune) => t.lash[c][side][k],
      set: (t: Tune, v: number) => (t.lash[c][side][k] = v),
      show: (v: number) => v.toFixed(3).replace(/0$/, ''),
    }))));

export const lashState = ({ nominal, tol }: { nominal: number; tol: number }, v: number): 'tight' | 'loose' | 'ok' =>
  v < nominal - tol - 1e-6 ? 'tight' : v > nominal + tol + 1e-6 ? 'loose' : 'ok';
