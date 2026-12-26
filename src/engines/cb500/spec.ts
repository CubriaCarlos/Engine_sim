import { engineSpec } from '../../sim/spec';

/** 1995 Honda CB500 (PC26). `est` marks values I could not source. */
export const CB500 = engineSpec({
  id: 'cb500',
  name: 'CB500 twin, 1995',
  bore: 0.073,
  stroke: 0.0596,
  rod: 0.112, // est
  compression: 10.5,
  cylPitch: 0.102, // est
  // Cylinder 2 follows cylinder 1 by 180°: firing gaps 180/540.
  fireAt: [0, 180],
  teeth: {
    primaryDrive: 38,
    primaryDriven: 74,
    balancer: 38,
    oilPumpDrive: 25,
    oilPumpDriven: 21,
    starterDriven: 50,
    starterPinion: 13,
    starterWheel: 52,
    starterMotor: 9,
    crankSprocket: 16,
    camSprocket: 32,
  },
  // First and fourth from a parts list. The rest are the teeth that give the published ratios; third could also be 28/16.
  gears: [[45, 13], [38, 17], [35, 20], [34, 23], [32, 25], [26, 23]],
  final: [[40, 15]],
  chain: { size: 525, links: 108 }, // links est
  tyre: [130, 80, 17],
  bikeMass: 250,
  dragArea: 0.42, // est, from its top speed
  idle: { target: 1300, tol: 100 },
  redline: 10500,
  revLimit: 11000, // est
  tachoMax: 12000,
  lash: { in: { nominal: 0.16, tol: 0.02 }, ex: { nominal: 0.25, tol: 0.02 } },
  shimStep: 0.025,
  stock: { clutchFreePlay: 15, idleScrew: 3 },
  jets: { pilotTurns: 2.5, mainJet: 122, slowJet: 38, floatLevel: 13.7, clip: 3 },
  // Timing, lift and sizes all est.
  valves: {
    in: { lift: 8.1, dia: 0.028, centre: 360 + 104, halfDur: 67, ramp: 0.25, baseR: 15, bucketR: 14 },
    ex: { lift: 7.3, dia: 0.024, centre: 360 - 108, halfDur: 65, ramp: 0.33, baseR: 15, bucketR: 14 },
  },
  clutch: {
    frictionPlates: 7, // est from the fiche drawing
    steelPlates: 6,
    springs: 4,
    plateNew: 3.0,
    steel: 1.6,
    maxLift: 1.6,
    reff: 0.061,
    mu: 0.13,
    clampN: 1720,
  },
  thermo: { opens: 82, full: 95, fanOn: 100, fanOff: 94, lamp: 115 }, // est
  // From here down: est, tuned until power, idle and warm-up matched the published figures.
  cooling: { jacket: 900, loop: 900, radiator: 1 },
  gas: {
    runnerK: 4.9e-3,
    vPort: 1.0e-4,
    vHeader: 4.6e-4,
    headerK: 2.15e-3,
    headerCda: 8.2e-4,
    vCollector: 4.5e-3,
    silencerCda: 7.5e-4,
    openCda: 1.1e-3,
    cd: 0.8,
    charge: 2.4e-4,
    popFuel: 1.1e-5,
  },
  carb: { bore: 0.034, slideW: 0.03, shut: 1.4, perTurn: 0.6, bypass: 0.6e-6, chokeAir: 2.0e-6 },
  advance: { base: 10, rise: 21, from: 1500, to: 5200 },
  knockP: 1.45e6,
  starter: { torque: 82, free: 50 },
  sound: { header: 0.00235, can: 0.0043, body: [86, 172, 335], airbox: [128, 305] },
  mech: { jEngine: 0.0165, jShaft: 0.0022, recip: 0.33, mass: 57, iRoll: 1.5, iRock: 1.25 },
});
