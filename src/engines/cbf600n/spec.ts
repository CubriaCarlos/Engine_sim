import { engineSpec } from '../../sim/spec';

/**
 * 2004 Honda CBF600N (PC38), on carburettors. The CBR600F3's crankcase, crank and gearbox under a softer head:
 * less compression, milder cams, smaller carburettors, catalysts. The injected CBF600 of 2008 is another engine.
 * `est` marks values I could not source.
 */
export const CBF600N = engineSpec({
  id: 'cbf600n',
  name: 'CBF600N four, 2004',
  bore: 0.065,
  stroke: 0.0452,
  rod: 0.091, // est
  compression: 11.6,
  cylPitch: 0.071, // est
  fireAt: [0, 180, 540, 360],
  teeth: {
    primaryDrive: 44,
    primaryDriven: 82,
    oilPumpDrive: 26,
    oilPumpDriven: 25,
    starterDriven: 47,
    starterPinion: 10,
    starterWheel: 47,
    starterMotor: 9, // est
    crankSprocket: 17,
    camSprocket: 34,
  },
  // Tooth for tooth the F3's.
  gears: [[41, 14], [33, 16], [28, 17], [26, 19], [24, 20], [25, 23]],
  final: [[43, 15]],
  chain: { size: 525, links: 116 },
  tyre: [160, 60, 17],
  bikeMass: 285, // 215 kg wet and a rider
  dragArea: 0.53, // est, from its top speed
  idle: { target: 1300, tol: 100 },
  redline: 11500, // where the red starts on the dial, which reads some 500 high up there
  revLimit: 11700, // est
  tachoMax: 13000, // est
  lash: { in: { nominal: 0.16, tol: 0.03 }, ex: { nominal: 0.22, tol: 0.03 } },
  shimStep: 0.025,
  stock: { clutchFreePlay: 15, idleScrew: 3 },
  // Two carburettors have a #102 main jet, two a #105. Pilot screw, float height and needle clip est.
  jets: { pilotTurns: 2.5, mainJet: 102, slowJet: 40, floatLevel: 13.7, clip: 3 },
  // Timing, lift and sizes est, but the intake valve is the F3's by its part number, and the cams are known to be softer.
  valves: {
    in: { lift: 7.6, dia: 0.0255, centre: 360 + 100, halfDur: 65, ramp: 0.25, baseR: 15, bucketR: 13 },
    ex: { lift: 6.9, dia: 0.0215, centre: 360 - 106, halfDur: 66, ramp: 0.3, baseR: 15, bucketR: 13 },
  },
  clutch: {
    frictionPlates: 9,
    steelPlates: 8, // est
    springs: 5, // est
    plateNew: 3.0,
    steel: 1.6,
    maxLift: 1.6,
    reff: 0.055,
    mu: 0.13,
    clampN: 2000,
  },
  thermo: { opens: 82, full: 95, fanOn: 100, fanOff: 94, lamp: 115 }, // thermostat from the 2003 Hornet, rest est
  // From here down: est, tuned until power, idle and warm-up matched the published figures.
  cooling: { jacket: 1450, loop: 1450, radiator: 1.6 },
  gas: {
    runnerK: 4.4e-3,
    vPort: 6.0e-5,
    vHeader: 2.6e-4,
    headerK: 1.4e-3,
    headerCda: 5.6e-4, // catalysts
    vCollector: 5.0e-3,
    silencerCda: 1.8e-3,
    openCda: 2.6e-3,
    cd: 0.66,
    charge: 1.5e-4,
    popFuel: 6.6e-6,
  },
  carb: { bore: 0.034, slideW: 0.025, shut: 1.0, perTurn: 0.45, bypass: 0.36e-6, chokeAir: 1.2e-6 },
  advance: { base: 10, rise: 24, from: 1500, to: 6000 },
  knockP: 1.75e6,
  starter: { torque: 82, free: 50 },
  sound: { header: 0.0021, can: 0.0036, body: [105, 210, 410], airbox: [150, 360] },
  est: ['carbs'],
  mech: { jEngine: 0.012, jShaft: 0.0022, recip: 0.24, mass: 61.9, iRoll: 1.6, iRock: 1.9 },
});
