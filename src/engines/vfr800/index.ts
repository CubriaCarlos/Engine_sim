import { buildInjection } from '../../scene/injection';
import { BUILDERS, buildEngine } from '../../scene/model';
import { buildSideRadiators, buildVeeAirbox } from '../../scene/vee';
import type { EngineModel } from '..';
import { VFR800_LAYOUT } from './layout';
import { buildSingleArm } from './parts';
import { VFR800 } from './spec';

// Its arm, wheel and brake make one drawing.
const { rearWheel: _, ...rest } = BUILDERS;

export const vfr800: EngineModel = {
  spec: VFR800,
  label: 'VFR800',
  systems: { intake: 'Intake and injection' },
  views: {
    whole: { from: [5.8, 5.8, 22.4], at: [-3.9, 0.9, 0] },
    covers: { from: [5.4, 6.4, 13.2], at: [0, 1.4, 0] },
    xray: { from: [6.6, 4.2, 12.6], at: [0.2, 1.3, 0] },
    clutch: { from: [1.6, 2.2, 6.8], at: [-0.8, 0.05, 1.7] },
    valves: { from: [1.6, 4.4, 9.4], at: [0.6, 1.8, 0] },
    carbs: { label: 'Throttle bodies', from: [-1.6, 5.6, 8.4], at: [0.6, 2.7, 0] },
    bottom: { from: [5.6, 3.8, 8.4], at: [0.2, 0.8, 0] },
    gas: { from: [2.2, 3.6, 16], at: [-0.9, 1.3, 0] },
    cooling: { from: [9.4, 4.8, -9.6], at: [0.6, 1.2, 0] },
  },
  build: () => buildEngine(VFR800, VFR800_LAYOUT, { ...rest, airbox: buildVeeAirbox, carbs: buildInjection, radiator: buildSideRadiators, swingarm: buildSingleArm }, {
    upperCase: { note: 'One casting: all four cylinders of the V, the water jackets and the top half of every main bearing.' },
    lowerCase: { note: 'Closes the three main bearings from below. The gearbox lives in the bay at the back.' },
    oilPan: { data: [['Oil change', '2.9 l'], ['With filter', '3.1 l'], ['Dry engine', '3.8 l'], ['Oil', '10W-40']] },
    oilFilter: { note: 'Spin-on cartridge at the front of the engine. The header pipes pass in front of it.', data: undefined },
    crank: {
      note: 'Two pins half a turn apart, each shared by a rear and a front rod. With 90° between the rows the main shakes cancel, so it needs no balancer.',
      data: [['Crank angle', '180°'], ['Angle between rows', '90°'], ['Main bearings', '3, plain (estimated)'], ['Firing gaps', '180°, 270°, 180° and 90°']],
    },
    oilPump: { data: [['Pressure', '4.9 bar at 6,000 rpm'], ['Drive', 'Chain, tooth counts estimated']] },
    valves: {
      name: 'Valves, springs and VTEC buckets',
      note: 'Below the change-over, one intake and one exhaust valve per cylinder stay shut: their buckets just slide over the stems. Then oil pressure pushes a pin across, locks bucket to stem, and all four work.',
      data: [['Intake clearance', '0.20 mm, cold'], ['Exhaust clearance', '0.35 mm, cold'], ['Tolerance', '± 0.03, VTEC valves ± 0.08'], ['Change-over', `${VFR800.vtec!.on.toLocaleString('en')} rpm`], ['Shims', '0.025 mm steps']],
    },
    camshafts: { note: 'Intake on the side of the valley, exhaust on the outside. Chains drive them: the older VFR did it with gears, and some riders never forgave Honda.' },
    camCaps: { data: undefined },
    camChain: { note: 'Each row has its own, both at the right-hand end of the crank.' },
    tensioner: { note: 'A spring-loaded plunger pushes the slipper blade against the slack run. The front one hides under the throttle bodies.' },
    plugs: { data: [['Type', 'NGK IMR9B-9H'], ['Gap', '0.8 to 0.9 mm']] },
    plugLeads: { name: 'Plug caps with coils', note: 'Each cap has its own ignition coil built in, so there are no high-tension leads to leak.', data: [['Timing at idle', '15° before top'], ['Firing order', '1-3-2-4']] },
    rightCover: { note: 'Hides the clutch, the primary drive, both cam chains and the ignition pulse rotor.' },
    lifterPlate: {
      note: 'The springs pull the inner pressure plate outwards against the pack. Fluid from the lever pushes this plate in and lets the pack go.',
      data: [['Springs', '5 (estimated)'], ['Free length', '46.7 mm'], ['Release', 'Hydraulic']],
    },
    plates: {
      note: 'Friction plates turn with the basket, steels with the centre. Eight and seven give sixteen rubbing faces.',
      data: [['Friction plates', '8 (estimated)'], ['Steel plates', '7 (estimated)'], ['Thickness, new', '2.92 to 3.08 mm'], ['Wear limit', '2.5 mm']],
    },
    pressurePlate: { note: 'Squeezes the pack from behind, with posts reaching out through the centre to the springs.' },
    basket: { data: [['Gear', '64 teeth'], ['Ratio', VFR800.primary.toFixed(3)]] },
    pulseRotor: { note: 'Points on its rim sweep past a pickup and tell the ignition box where the crank is. Their number is estimated.' },
    leftCover: { data: undefined },
    starterGears: { data: [['Driven gear', `${VFR800.teeth.starterDriven} teeth (estimated)`], ['Reduction', 'About 25 : 1 (estimated)']] },
    starterMotor: { note: 'Low at the front, under the front cylinders (estimated).', first: ['headers'], pull: [120, -120, 0] },
    headers: { note: 'Four into one. The pulses come in an uneven pattern, 180°, 270°, 180° and 90° apart, and that is the V4 drone.' },
    silencer: { name: 'Silencers', note: 'A pair under the seat. Take them off and apologise to the neighbours.' },
    fan: { data: [['On', '98 to 102 °C'], ['Off', '93 to 97 °C']] },
    rearSprocket: { first: ['chain'] },
    jacketPipe: { note: 'Feeds the water jacket of the front cylinders.' },
  }),
};
