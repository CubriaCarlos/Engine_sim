import type { PartText } from '../../scene/assembly';
import { BUILDERS, buildEngine } from '../../scene/model';
import type { EngineModel } from '..';
import { CBR600F3_LAYOUT } from './layout';
import { buildAirbox, buildOilCooler } from './parts';
import { CBR600F3 } from './spec';

const jets = CBR600F3.jets!;

/** The CBF600N starts from these too. */
export const F3_TEXT: Record<string, PartText> = {
  lowerCase: { note: 'Closes the five main bearings from below. The gearbox lives in the bay at the back.' },
  oilPan: { data: [['Capacity', '3.5 or 4.2 l, sources differ'], ['Oil', '10W-40']] },
  oilFilter: { note: 'Spin-on cartridge at the front of the engine. The header pipes pass either side of it.', data: undefined },
  crank: {
    note: 'A flat crank: the outer two pistons rise as the inner two fall. That cancels the main shake and leaves a buzz at twice engine speed. The primary gear is cut straight into the last web.',
    data: [['Crank angle', '180°'], ['Main bearings', '5, plain'], ['Firing gaps', 'Every 180°'], ['Primary gear', '44 teeth']],
  },
  oilPump: { data: [['Drive', 'Chain, tooth counts estimated']] },
  pistons: { note: 'Shorter stroke and lighter than a CB500 piston, so it can turn nearly 3,000 rpm faster at a similar piston speed.' },
  valves: { data: [['Intake clearance', '0.16 ± 0.03 mm, cold (estimated)'], ['Exhaust clearance', '0.22 ± 0.03 mm, cold (estimated)'], ['Springs', 'Two per valve, drawn as one'], ['Shims', '0.025 mm steps']] },
  camshafts: { note: 'Intake at the back, exhaust at the front, both at half crank speed from a chain at the right-hand end.' },
  camCaps: { data: undefined },
  camChain: { note: 'Runs up the right-hand end of the engine, outside cylinder 4.' },
  plugs: { data: undefined },
  plugLeads: {
    note: 'Two coils, two plugs each. Both plugs of a pair fire together: one lights its cylinder, the other sparks into spent gas and does nothing.',
    data: [['Ignition', 'Digital transistorised (estimated)'], ['Firing order', '1-2-4-3'], ['Coils', '2 (estimated)']],
  },
  lifterPlate: {
    note: 'Five springs pull the inner pressure plate outwards against the pack. Pulling the lever pushes this plate in and lets the pack go.',
    data: [['Springs', '5 (estimated)'], ['Lever free play', '10 to 20 mm']],
  },
  plates: {
    note: 'Friction plates turn with the basket, steels with the centre. Nine and eight give eighteen rubbing faces.',
    data: [['Friction plates', '9'], ['Steel plates', '8 (estimated)'], ['Wear limit', '2.6 mm (estimated)']],
  },
  pressurePlate: { note: 'Squeezes the pack from behind, with five posts reaching out through the centre to the springs.' },
  basket: { note: 'Always turning with the crank, straight off the gear on its last web. The sprocket on its back drives the oil pump.', data: [['Gear', '82 teeth'], ['Ratio', CBR600F3.primary.toFixed(3)]] },
  leftCover: { data: undefined },
  carbs: {
    note: 'Four constant-velocity carburettors on one rail. Your hand opens only the butterflies; engine vacuum decides how far each slide lifts.',
    data: [['Bore', '36 mm'], ['Main jet', `#${jets.mainJet}`], ['Slow jet', `#${jets.slowJet}`], ['Pilot screw', `${jets.pilotTurns} turns out (estimated)`], ['Float level', `${jets.floatLevel} mm (estimated)`]],
  },
  headers: { note: 'Four pipes into one. The pulses arrive evenly, every half turn of the crank, and at high revs they blur into a howl.' },
  radiator: { data: undefined },
};

export const cbr600f3: EngineModel = {
  spec: CBR600F3,
  label: 'CBR600F3',
  views: {
    xray: { from: [7.4, 3.8, 11.2], at: [-0.4, 0.95, 0.2] },
    clutch: { from: [1.7, 2.2, 7.2], at: [-1.0, 0.05, 1.5] },
    valves: { from: [5.6, 6.4, 3.1], at: [1.5, 2.15, -0.1] },
    carbs: { from: [-4.6, 3.3, 5.2], at: [-0.3, 2.3, 0] },
    gas: { from: [2.6, 3.4, 13.4], at: [-1.2, 1, 0] },
  },
  build: () => buildEngine(CBR600F3, CBR600F3_LAYOUT, { ...BUILDERS, airbox: buildAirbox, oilCooler: buildOilCooler }, F3_TEXT),
};
