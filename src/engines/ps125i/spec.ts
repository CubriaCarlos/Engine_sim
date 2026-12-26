import { engineSpec } from '../../sim/spec';

/**
 * 2007 Honda PS125i (JF17). Its engine is the SH125i's, whose service manual the figures come from.
 * `est` marks values I could not source.
 */
export const PS125I = engineSpec({
  id: 'ps125i',
  name: 'PS125i scooter, 2007',
  bore: 0.0524,
  stroke: 0.0578,
  rod: 0.1, // est
  compression: 11,
  cylPitch: 0, // only one
  fireAt: [0],
  valvesPerSide: 1,
  teeth: {
    primaryDrive: 1,
    primaryDriven: 1,
    oilPumpDrive: 17, // est, down to the last sprocket
    oilPumpDriven: 29,
    starterDriven: 48,
    starterPinion: 14,
    starterWheel: 42,
    starterMotor: 10,
    crankSprocket: 17,
    camSprocket: 34,
  },
  // No gearbox: the belt is in `cvt`, and what follows it is the final reduction.
  final: [[47, 12], [35, 12]],
  tyre: [130, 70, 13],
  bikeMass: 205, // 135 kg wet and a rider
  dragArea: 0.6, // est, no top speed to check it by
  idle: { target: 1500, tol: 100 },
  redline: 9500, // est
  revLimit: 9900, // est
  tachoMax: 11000,
  lash: { in: { nominal: 0.16, tol: 0.02 }, ex: { nominal: 0.25, tol: 0.02 } },
  shimStep: 0.01,
  screws: true,
  stock: { clutchFreePlay: 0, idleScrew: 3 },
  injection: { pressure: 294, flow: 1.4e-3 }, // flow est
  // Opens and shuts at the factory angles at 1 mm lift. Lift and sizes est.
  valves: {
    in: { lift: 7.0, dia: 0.026, centre: 360 + 100, halfDur: 68.6, ramp: 0.25, baseR: 12.5, bucketR: 14 },
    ex: { lift: 6.6, dia: 0.022, centre: 360 - 105, halfDur: 69.1, ramp: 0.33, baseR: 12.5, bucketR: 14 },
  },
  // Ratios, lining and belt are Honda's. Shift speeds, bite and grip est.
  cvt: { low: 2.64, high: 0.82, shift: [4600, 7600], bite: 116, grip: 1.6e-3, lining: 4, belt: [22.5, 21.5] },
  thermo: { opens: 82, full: 95, fanOn: 100, fanOff: 95, lamp: 115 }, // fan and lamp est
  // From here down: est, tuned until power, idle and warm-up matched the published figures.
  cooling: { jacket: 330, loop: 300, radiator: 0.4, mass: 0.3 },
  gas: {
    runnerK: 1.83e-3,
    vPort: 3.87e-5,
    vHeader: 1.63e-4,
    headerK: 9.49e-4,
    headerCda: 4.02e-4,
    vCollector: 4.44e-3,
    silencerCda: 4.42e-4,
    openCda: 8.0e-4,
    cd: 0.8,
    charge: 1.2e-4,
    popFuel: 5.4e-6,
  },
  carb: { bore: 0.026, shut: 1.35, perTurn: 0.52, bypass: 0.5e-6, chokeAir: 1.4e-6 },
  advance: { base: 10, rise: 20, from: 1800, to: 5500 }, // 10° at idle is Honda's
  knockP: 1.6e6,
  starter: { torque: 24, free: 62 },
  dyno: 1.33e-5,
  sound: { header: 0.0024, can: 0.0028, body: [125, 265, 520], airbox: [190, 430] },
  mech: { jEngine: 0.0075, jShaft: 0.003, recip: 0.13, mass: 31, iRoll: 0.8, iRock: 0.7, buzz: 1.6, aux: 60 }, // 31 kg is Honda's
});
