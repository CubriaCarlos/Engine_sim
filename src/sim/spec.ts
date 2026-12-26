export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export type Side = 'in' | 'ex';

/** Centreline is in crank degrees after firing TDC, `halfDur` in cam degrees, the rest in mm (`dia` in m). */
export interface ValveSpec { lift: number; dia: number; centre: number; halfDur: number; ramp: number; baseR: number; bucketR: number }

/** Driven and driving teeth. */
export type Pair = readonly [number, number];

/**
 * Everything the physics knows about one engine. SI units unless the name says otherwise.
 * Data lives in `src/engines/<id>/spec.ts`; values there with no source are marked `est`.
 */
export interface EngineData {
  id: string;
  name: string;
  bore: number;
  stroke: number;
  rod: number;
  compression: number;
  /** Between neighbours in the same row. */
  cylPitch: number;
  /** Cycle angle at which each cylinder fires, in the maker's numbering. */
  fireAt: readonly number[];
  /** V engines: how far forward of upright each cylinder leans, degrees, and where it stands along the crank, m to the right. */
  vee?: { lean: readonly number[]; z: readonly number[] };
  /** Where each cylinder is, for engines whose numbering does not simply run left to right. */
  where?: readonly string[];
  /** Valves on each side of a cylinder. Two, if left out. */
  valvesPerSide?: 1;
  /** The second valve of every pair stays shut until `on`, and shuts again below `off`, rpm. */
  vtec?: { on: number; off: number };
  teeth: {
    /** Both 1 with a belt drive, whose ratio is in `cvt`. */
    primaryDrive: number;
    primaryDriven: number;
    /** Leave out on engines with no balancer shaft. */
    balancer?: number;
    oilPumpDrive: number;
    oilPumpDriven: number;
    starterDriven: number;
    starterPinion: number;
    starterWheel: number;
    starterMotor: number;
    crankSprocket: number;
    camSprocket: number;
  };
  /** Teeth on the output shaft and on the input shaft, first gear upwards. Leave out with a belt drive. */
  gears?: readonly Pair[];
  /** What comes between there and the wheel, driven and driving teeth: a chain on bikes, gears on scooters. */
  final: readonly Pair[];
  /** Trade size, which sets its width, and length. The pitch is 5/8 inch on all of them. */
  chain?: { size: 525 | 530; links: number };
  /** Back tyre as written on its side: width in mm, height in % of that, rim in inches. */
  tyre: readonly [number, number, number];
  /** With a rider. */
  bikeMass: number;
  /** Frontal area times drag coefficient, rider included, m². */
  dragArea: number;
  idle: { target: number; tol: number };
  redline: number;
  revLimit: number;
  /** Full scale of the rev counter. */
  tachoMax: number;
  lash: Record<Side, { nominal: number; tol: number }>;
  /** Smallest change the shims, or the adjusting screws, allow. */
  shimStep: number;
  /** Clearance is set with a screw and lock nut on each rocker. */
  screws?: true;
  stock: { clutchFreePlay: number; idleScrew: number };
  /** Carburetted engines have this, the rest have `injection`. */
  jets?: { pilotTurns: number; mainJet: number; slowJet: number; floatLevel: number; clip: number };
  /** Rail pressure, kPa, and what one injector passes at that pressure, kg/s. */
  injection?: { pressure: number; flow: number };
  valves: Record<Side, ValveSpec>;
  /** Lever-operated plate clutch. Scooters have `cvt` instead. */
  clutch?: {
    /** Fluid takes up the wear, so there is no free play to set. */
    hydraulic?: true;
    frictionPlates: number;
    steelPlates: number;
    springs: number;
    plateNew: number;
    steel: number;
    maxLift: number;
    reff: number;
    mu: number;
    clampN: number;
  };
  /**
   * Belt between two pulleys that change size, then a clutch that closes by itself.
   * `low` and `high` are the end ratios, `shift` the engine speeds the rollers hold it at with the throttle shut and open, rpm.
   * `bite` is the driven pulley speed at which the shoes touch, rad/s, `grip` the torque they pass per (rad/s)² above it.
   * `lining` is the thickness of the shoes' lining and `belt` the width of the belt, new and worn out, mm.
   */
  cvt?: { low: number; high: number; shift: [number, number]; bite: number; grip: number; lining: number; belt: [number, number] };
  /** °C. */
  thermo: { opens: number; full: number; fanOn: number; fanOff: number; lamp: number };
  /** W/K: head to coolant, coolant to radiator, and how much bigger the radiator, and the metal and water, are than a CB500's. */
  cooling: { jacket: number; loop: number; radiator: number; mass?: number };
  /** Pipe area over length sets inertia, volumes set the spring it bounces on. */
  gas: {
    runnerK: number;
    vPort: number;
    vHeader: number;
    headerK: number;
    headerCda: number;
    vCollector: number;
    silencerCda: number;
    openCda: number;
    cd: number;
    /** One cylinder's charge at full throttle, kg. */
    charge: number;
    /** Unburnt fuel in a header that is enough to go off, kg. */
    popFuel: number;
  };
  carb: {
    bore: number;
    /** Throttle bodies have no slide. */
    slideW?: number;
    /** Butterfly opening with the idle screw right out, and what each turn adds, degrees. */
    shut: number;
    perTurn: number;
    /** Air passages around the shut butterfly, m²: always open, and with the choke pulled or the injection's fast idle at work. */
    bypass: number;
    chokeAir: number;
  };
  /** Degrees before TDC: `base` at tickover, `rise` more between the two speeds. */
  advance: { base: number; rise: number; from: number; to: number };
  /** Cylinder pressure at the spark that the fuel can just about stand, Pa. */
  knockP: number;
  starter: { torque: number; free: number };
  /** Dyno brake torque at full lever per (rad/s)² of the output shaft. */
  dyno?: number;
  /** Pulse travel time along header and silencer, s, and what the silencer body and airbox ring at, Hz. */
  sound: { header: number; can: number; body: [number, number, number]; airbox: [number, number] };
  /** Settings shown to the user that have no source, so the page can say so. */
  est?: readonly ('lash' | 'idle' | 'carbs' | 'pressure')[];
  mech: {
    jEngine: number;
    jShaft: number;
    /** Reciprocating mass per cylinder. */
    recip: number;
    mass: number;
    iRoll: number;
    iRock: number;
    /** How hard a healthy one shakes at speed, against a CB500. */
    buzz?: number;
    /** What alternator, pumps and seals take, W. */
    aux?: number;
  };
}

export interface EngineSpec extends EngineData {
  cylinders: number;
  /** Per cylinder: forward lean, degrees (0 on inline engines, however they sit), and position along the crank, m to the right. */
  lean: readonly number[];
  cylZ: readonly number[];
  /** Indexes of the valves on one side. */
  pair: readonly number[];
  crankR: number;
  pistonArea: number;
  vSwept: number;
  vClear: number;
  primary: number;
  /** Shaft turns in per turn out, one per gear. */
  ratios?: readonly number[];
  finalDrive: number;
  wheelR: number;
}

export function engineSpec(d: EngineData): EngineSpec {
  const pistonArea = (Math.PI / 4) * d.bore * d.bore;
  const vSwept = pistonArea * d.stroke;
  const cylinders = d.fireAt.length;
  return {
    ...d,
    cylinders,
    lean: d.vee?.lean ?? d.fireAt.map(() => 0),
    cylZ: d.vee?.z ?? d.fireAt.map((_, i) => (i - (cylinders - 1) / 2) * d.cylPitch),
    pair: d.valvesPerSide === 1 ? [0] : [0, 1],
    crankR: d.stroke / 2,
    pistonArea,
    vSwept,
    vClear: vSwept / (d.compression - 1),
    primary: d.teeth.primaryDriven / d.teeth.primaryDrive,
    ratios: d.gears?.map(([driven, driving]) => driven / driving),
    finalDrive: d.final.reduce((all, [driven, driving]) => (all * driven) / driving, 1),
    wheelR: d.tyre[2] * 0.0127 + d.tyre[0] * d.tyre[1] * 1e-5,
  };
}

/** "cylinder 2", with where to find it on a V. */
export const cylName = ({ where }: Pick<EngineData, 'where'>, c: number): string => `cylinder ${c + 1}${where ? ` (${where[c]})` : ''}`;
