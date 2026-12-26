import { engineSpec } from '../../sim/spec';

/** 2002 Honda VFR800 VTEC (RC46-2). `est` marks values I could not source. */
export const VFR800 = engineSpec({
  id: 'vfr800',
  name: 'VFR800 V4 VTEC, 2002',
  bore: 0.072,
  stroke: 0.048,
  rod: 0.1, // est
  compression: 11.6,
  cylPitch: 0.09, // est
  // 1, 180° to 3, 270° to 2, 180° to 4, 90° back to 1. Two pins at 180°, a front and a rear rod on each.
  fireAt: [0, 450, 180, 630],
  vee: { lean: [-35, 55, -35, 55], z: [-0.056, -0.034, 0.034, 0.056] }, // 90° apart, the rest est
  where: ['rear left', 'front left', 'rear right', 'front right'],
  vtec: { on: 6800, off: 6500 }, // `off` est; road tests of the day said 7,000
  teeth: {
    primaryDrive: 33,
    primaryDriven: 64,
    oilPumpDrive: 25, // est, down to the last sprocket
    oilPumpDriven: 21,
    starterDriven: 47,
    starterPinion: 10,
    starterWheel: 47,
    starterMotor: 9,
    crankSprocket: 16,
    camSprocket: 32,
  },
  gears: [[37, 13], [33, 16], [30, 19], [31, 24], [30, 27], [28, 29]],
  final: [[43, 16]],
  chain: { size: 530, links: 110 },
  tyre: [180, 55, 17],
  bikeMass: 310, // est, with a rider
  dragArea: 0.4, // est, from its top speed
  idle: { target: 1200, tol: 100 },
  redline: 11700,
  revLimit: 12000, // est
  tachoMax: 13000,
  lash: { in: { nominal: 0.2, tol: 0.03 }, ex: { nominal: 0.35, tol: 0.03 } },
  shimStep: 0.025,
  stock: { clutchFreePlay: 5, idleScrew: 3 },
  injection: { pressure: 343, flow: 2.2e-3 }, // est
  est: ['pressure'],
  // Opens and shuts at the factory angles at 1 mm lift. Lift from the lobe height less an est base circle, sizes est.
  valves: {
    in: { lift: 8.0, dia: 0.0285, centre: 360 + 100.5, halfDur: 69.3, ramp: 0.28, baseR: 14, bucketR: 14 },
    ex: { lift: 7.1, dia: 0.024, centre: 360 - 102.5, halfDur: 70.2, ramp: 0.42, baseR: 14, bucketR: 14 },
  },
  clutch: {
    hydraulic: true,
    frictionPlates: 8, // est, from a road test
    steelPlates: 7,
    springs: 5, // est
    plateNew: 3.0,
    steel: 1.6, // est, down to the last line
    maxLift: 1.6,
    reff: 0.06,
    mu: 0.13,
    clampN: 2700,
  },
  thermo: { opens: 78, full: 92, fanOn: 100, fanOff: 95, lamp: 115 }, // fan figures are Honda's, the rest est
  // From here down: est, tuned until power, idle and warm-up matched the published figures.
  cooling: { jacket: 1600, loop: 1600, radiator: 1.7, mass: 1.3 },
  gas: {
    runnerK: 2.95e-3,
    vPort: 4.72e-5,
    vHeader: 4.67e-4,
    headerK: 2.3e-3,
    headerCda: 9.63e-4,
    vCollector: 6.47e-3,
    silencerCda: 1.35e-3,
    openCda: 2.8e-3,
    cd: 0.8,
    charge: 1.9e-4,
    popFuel: 8.4e-6,
  },
  carb: { bore: 0.036, shut: 0.95, perTurn: 0.44, bypass: 0.5e-6, chokeAir: 2.0e-6 },
  advance: { base: 15, rise: 16, from: 1500, to: 6000 }, // 15° at idle is Honda's
  knockP: 1.75e6,
  starter: { torque: 95, free: 50 },
  sound: { header: 0.0022, can: 0.004, body: [95, 190, 370], airbox: [140, 330] },
  mech: { jEngine: 0.0165, jShaft: 0.0024, recip: 0.27, mass: 72.4, iRoll: 2.0, iRock: 1.9 }, // 72.4 kg is Honda's
});
