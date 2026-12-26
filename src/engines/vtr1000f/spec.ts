import { engineSpec } from '../../sim/spec';

/** 1997 Honda VTR1000F Firestorm (SC36). `est` marks values I could not source. */
export const VTR1000F = engineSpec({
  id: 'vtr1000f',
  name: 'VTR1000F V-twin, 1997',
  bore: 0.098,
  stroke: 0.066,
  rod: 0.125, // est
  compression: 9.4,
  cylPitch: 0, // one cylinder per row
  // Both rods share one crank pin. Front, 270°, rear, 450°.
  fireAt: [0, 270],
  vee: { lean: [60, -30], z: [-0.0115, 0.0115] }, // 90° apart, the rest est
  where: ['front', 'rear'],
  teeth: {
    primaryDrive: 44,
    primaryDriven: 74,
    oilPumpDrive: 25, // est, down to the last sprocket
    oilPumpDriven: 21,
    starterDriven: 50,
    starterPinion: 13,
    starterWheel: 52,
    starterMotor: 9,
    crankSprocket: 17,
    camSprocket: 34,
  },
  gears: [[41, 15], [29, 16], [30, 21], [35, 29], [27, 25], [25, 26]],
  final: [[41, 16]],
  chain: { size: 530, links: 102 },
  tyre: [180, 55, 17],
  bikeMass: 284, // 214 kg wet and a rider
  dragArea: 0.38, // est, from its top speed
  idle: { target: 1100, tol: 100 },
  redline: 9500,
  revLimit: 9900, // est
  tachoMax: 11000,
  lash: { in: { nominal: 0.16, tol: 0.03 }, ex: { nominal: 0.31, tol: 0.03 } }, // tolerance est
  shimStep: 0.025,
  stock: { clutchFreePlay: 5, idleScrew: 3 },
  jets: { pilotTurns: 1.625, mainJet: 175, slowJet: 45, floatLevel: 16.6, clip: 3 }, // clip est
  // Opens and shuts at the factory angles at 1 mm lift. Lift from the lobe height less an est base circle, exhaust size est.
  valves: {
    in: { lift: 9.9, dia: 0.038, centre: 360 + 102.5, halfDur: 74, ramp: 0.25, baseR: 15, bucketR: 16 },
    ex: { lift: 10.0, dia: 0.033, centre: 360 - 107.5, halfDur: 74, ramp: 0.38, baseR: 15, bucketR: 16 },
  },
  clutch: {
    hydraulic: true,
    frictionPlates: 10, // from a parts list
    steelPlates: 9,
    springs: 5, // est
    plateNew: 3.8,
    steel: 1.6, // est, down to the last line
    maxLift: 1.6,
    reff: 0.061,
    mu: 0.13,
    clampN: 2200,
  },
  thermo: { opens: 75, full: 90, fanOn: 100, fanOff: 94, lamp: 115 }, // fan and lamp est
  // From here down: est, tuned until power, idle and warm-up matched the published figures.
  cooling: { jacket: 1500, loop: 1500, radiator: 1.6, mass: 1.4 },
  gas: {
    runnerK: 4.75e-3,
    vPort: 1.26e-4,
    vHeader: 1.07e-3,
    headerK: 3.73e-3,
    headerCda: 2.05e-3,
    vCollector: 2.55e-2,
    silencerCda: 2.63e-3,
    openCda: 4.2e-3,
    cd: 0.86,
    charge: 4.8e-4,
    popFuel: 2.2e-5,
  },
  carb: { bore: 0.048, slideW: 0.042, shut: 1, perTurn: 0.58, bypass: 1.0e-6, chokeAir: 3.4e-6 },
  advance: { base: 15, rise: 18, from: 1500, to: 5000 }, // 15° at idle is Honda's
  knockP: 1.4e6,
  starter: { torque: 130, free: 46 },
  sound: { header: 0.0026, can: 0.0045, body: [72, 145, 290], airbox: [110, 260] },
  mech: { jEngine: 0.036, jShaft: 0.0026, recip: 0.6, mass: 74.2, iRoll: 2.2, iRock: 1.9, buzz: 1.25 }, // 74.2 kg is Honda's
});
