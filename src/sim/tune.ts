import type { EngineSpec, Side } from './spec';

export type Load = 'free' | 'road' | 'dyno';

export interface Controls {
  ignition: boolean;
  starter: boolean;
  throttle: number;
  choke: number;
  /** 0 = lever released, 1 = pulled to the bar. */
  clutch: number;
  load: Load;
  /** Dyno brake strength 0..1. */
  brake: number;
  /** 0 is neutral, which is all the dyno allows. Belt drives ignore it. */
  gear: number;
  /** The foot on the gear pedal: −1 pushed right down, 1 lifted right up. */
  foot: number;
  /** Wheel brakes, 0..1. With the wheel in the air only the back one has anything to stop. */
  stop: number;
}

export interface Tune {
  /** Cold clearance in mm: [cyl][in|ex][0|1]. */
  lash: Record<Side, number[]>[];
  pilotTurns: number[];
  mainJet: number;
  slowJet: number;
  clip: number;
  floatLevel: number;
  /** Injected engines: rail pressure against standard, blocked share of each injector, and what the computer reads as coolant temperature. */
  fuelPressure: number;
  injector: number[];
  coolantSensor: 'ok' | 'cold';
  vtec: 'ok' | 'off' | 'on';
  idleScrew: number;
  /** Butterfly offset of each carburettor or throttle body against the first, degrees. */
  sync: number[];
  filterClog: number;
  /** Unmetered air hole in each intake boot, mm². */
  bootLeak: number[];
  /** Leak past rings/valve seat, mm². */
  blowby: number[];
  timing: number;
  balancerTeeth: number;
  /** Grip the cam chain tensioner has lost, 0 to 1. */
  chainWear: number;
  freePlay: number;
  plateWear: number;
  springs: number;
  /** Belt drives: roller weight against standard, and how far the belt has worn, 0 to 1. */
  rollers: number;
  beltWear: number;
  thermostat: 'ok' | 'closed' | 'open';
  fan: boolean;
  coolant: number;
}

/** Injected engines keep these unused, so that a tune has the same shape on every engine. */
const NO_JETS = { pilotTurns: 0, mainJet: 0, slowJet: 0, clip: 0, floatLevel: 0 };

export const stockTune = ({ fireAt, lash, stock, pair, jets = NO_JETS }: EngineSpec): Tune => ({
  lash: fireAt.map(() => ({ in: pair.map(() => lash.in.nominal), ex: pair.map(() => lash.ex.nominal) })),
  pilotTurns: fireAt.map(() => jets.pilotTurns),
  mainJet: jets.mainJet,
  slowJet: jets.slowJet,
  clip: jets.clip,
  floatLevel: jets.floatLevel,
  fuelPressure: 1,
  injector: fireAt.map(() => 0),
  coolantSensor: 'ok',
  vtec: 'ok',
  idleScrew: stock.idleScrew,
  sync: fireAt.map(() => 0),
  filterClog: 0,
  bootLeak: fireAt.map(() => 0),
  blowby: fireAt.map(() => 0),
  timing: 0,
  balancerTeeth: 0,
  chainWear: 0,
  freePlay: stock.clutchFreePlay,
  plateWear: 0,
  springs: 1,
  rollers: 1,
  beltWear: 0,
  thermostat: 'ok',
  fan: true,
  coolant: 1,
});

/** Parts whose absence changes how the engine behaves rather than stopping it. */
export interface Fitted {
  airbox: boolean;
  filter: boolean;
  /** Per cylinder. `carbs` are carburettors or throttle bodies. */
  carbs: boolean[];
  injectors: boolean[];
  boots: boolean[];
  plug: boolean[];
  headers: boolean;
  silencer: boolean;
  /** Pulse rotor, coils and leads. Without them it still pumps, it just never lights. */
  spark: boolean;
  radiator: boolean;
  waterPump: boolean;
  fan: boolean;
  clutch: boolean;
  /** Everything from the gearbox to the back wheel. */
  drive: boolean;
  /** The gear pedal and its linkage. */
  gearPedal: boolean;
  /** The back brake and what works it. The front one is not on the bench. */
  rearBrake: boolean;
  starter: boolean;
  balancer: boolean;
  /** Every part the crank needs in order to turn over and make compression. */
  complete: boolean;
}

export const allFitted = ({ fireAt }: EngineSpec): Fitted => ({
  airbox: true,
  filter: true,
  carbs: fireAt.map(() => true),
  injectors: fireAt.map(() => true),
  boots: fireAt.map(() => true),
  plug: fireAt.map(() => true),
  headers: true,
  silencer: true,
  spark: true,
  radiator: true,
  waterPump: true,
  fan: true,
  clutch: true,
  drive: true,
  gearPedal: true,
  rearBrake: true,
  starter: true,
  balancer: true,
  complete: true,
});

type Edit = (t: Tune, s: EngineSpec) => void;
export interface Fault {
  label: string | ((s: EngineSpec) => string);
  hint: string;
  apply: Edit;
  /** Engines it can happen to. Every one, if left out. */
  on?: (s: EngineSpec) => boolean;
}

const carburetted = (s: EngineSpec) => s.jets !== undefined;
const injected = (s: EngineSpec) => s.injection !== undefined;
/** The second cylinder, or the only one. */
const victim = ({ cylinders }: EngineSpec) => Math.min(1, cylinders - 1);
const onCylinder = (what: string, pick = victim) => (s: EngineSpec) => (s.cylinders > 1 ? `${what}, cylinder ${pick(s) + 1}` : what);

/** Things a neglected or badly assembled engine does. Written for any number of cylinders. */
export const FAULTS: Record<string, Fault> = {
  tightEx: {
    label: (s) => (s.pair.length > 1 ? onCylinder('Tight exhaust valves', () => 0)(s) : 'Tight exhaust valve'),
    hint: 'Fine cold, then that cylinder fades as it warms up. A single or a twin dies and will not start hot, a four limps on.',
    apply: (t, s) => (t.lash[0].ex = s.pair.map((k) => 0.06 + 0.01 * k)),
  },
  looseValves: {
    label: 'Loose valves all round',
    hint: 'Sewing-machine tick from the head, slightly less power.',
    apply: (t, { lash, pair }) => t.lash.forEach((c) => {
      c.in = pair.map((k) => lash.in.nominal + 0.26 - 0.04 * k);
      c.ex = pair.map((k) => lash.ex.nominal + 0.27 - 0.04 * k);
    }),
  },
  camChain: {
    label: 'Tired cam chain tensioner',
    hint: 'A rattling tick at half crank speed that grows as the oil warms. Easily taken for a loose valve.',
    apply: (t) => (t.chainWear = 0.5),
  },
  sync: {
    label: (s) => (s.jets ? 'Carburettors out of sync' : 'Throttle bodies out of sync'),
    hint: 'The cylinders share the work unevenly at idle. Watch the engine rock.',
    // A third of the idle opening, whatever that is on this engine.
    apply: (t, { carb, stock }) => {
      const off = Math.round((carb.shut + carb.perTurn * stock.idleScrew) * 3.44) / 10;
      t.sync = t.sync.map((_, i) => (i % 2 ? -off : 0));
    },
    on: (s) => s.cylinders > 1,
  },
  leanIdle: {
    label: 'Pilot screws wound in',
    hint: 'Hard to start, hunts at idle, fine at full throttle.',
    apply: (t) => (t.pilotTurns = t.pilotTurns.map((v, i) => v * (i % 2 ? 0.62 : 0.74))),
    on: carburetted,
  },
  rich: {
    label: 'High float level and a fat main jet',
    hint: 'Black smoke, sooty plugs, lazy at the top end.',
    apply: (t) => ((t.floatLevel -= 8.7), (t.mainJet = Math.round(t.mainJet * 1.295)), (t.pilotTurns = t.pilotTurns.map((v) => v * 1.16))),
    on: carburetted,
  },
  injector: {
    label: onCylinder('Blocked injector'),
    hint: 'The computer opens it for the usual time, but less petrol comes out. That cylinder runs lean and misses.',
    apply: (t, s) => (t.injector[victim(s)] = s.cylinders > 1 ? 0.36 : 0.2),
    on: injected,
  },
  sensor: {
    label: 'Coolant sensor stuck at cold',
    hint: 'The computer keeps enriching for a cold engine that is not there. Black smoke, sooty plugs.',
    apply: (t) => (t.coolantSensor = 'cold'),
    on: injected,
  },
  fuelPump: {
    label: 'Tired fuel pump',
    hint: 'Low pressure in the rail, so every injector gives short measure.',
    apply: (t) => (t.fuelPressure = 0.74),
    on: injected,
  },
  boot: {
    label: onCylinder('Split intake boot'),
    hint: 'Air that nothing metered. The idle hunts and that cylinder runs lean.',
    apply: (t, s) => (t.bootLeak[victim(s)] = Math.min(1.6, (1.3 * s.gas.charge) / 2.4e-4)),
  },
  balancer: {
    label: 'Balancer shaft timed five teeth out',
    hint: 'Runs perfectly and shakes your fillings loose above 5,000.',
    apply: (t) => (t.balancerTeeth = 5),
    on: (s) => s.teeth.balancer !== undefined,
  },
  slip: {
    label: (s) => (s.clutch?.hydraulic ? 'Worn clutch plates' : 'Worn clutch, no free play'),
    hint: 'Revs climb, the output shaft does not follow. Try it on the dyno.',
    apply: (t, s) => ((t.plateWear = 0.46), (t.springs = 0.78), s.clutch?.hydraulic || (t.freePlay = -4)),
    on: (s) => s.clutch !== undefined,
  },
  vtec: {
    label: 'Dead VTEC solenoid',
    hint: 'Sweet and willing up to the change-over, then flat: it never gets its other eight valves.',
    apply: (t) => (t.vtec = 'off'),
    on: (s) => s.vtec !== undefined,
  },
  linings: {
    label: 'Worn clutch linings',
    hint: 'It revs and barely pulls away. Try it on the road.',
    apply: (t) => (t.plateWear = 2.6),
    on: (s) => s.cvt !== undefined,
  },
  belt: {
    label: 'Worn drive belt',
    hint: 'A narrow belt sinks into the pulleys. Lazy off the line, and it screams at top speed.',
    apply: (t) => (t.beltWear = 1),
    on: (s) => s.cvt !== undefined,
  },
  thermostat: {
    label: 'Thermostat stuck shut',
    hint: 'Gauge keeps climbing, radiator stays cold.',
    apply: (t) => (t.thermostat = 'closed'),
  },
  rings: {
    label: onCylinder('Tired rings'),
    hint: 'Low compression in one cylinder, lumpy cranking.',
    // A single has no other cylinder to carry it, so it gets off lighter.
    apply: (t, s) => (t.blowby[victim(s)] = s.cylinders > 1 ? 1.6 : 0.7),
  },
};

export const faultsOf = (s: EngineSpec): [string, Fault][] => Object.entries(FAULTS).filter(([, f]) => f.on?.(s) ?? true);
export const faultName = (id: string, s: EngineSpec): string => {
  const { label } = FAULTS[id];
  return typeof label === 'string' ? label : label(s);
};
