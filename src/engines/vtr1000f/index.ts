import { BUILDERS, buildEngine } from '../../scene/model';
import { buildSideRadiators, buildVeeAirbox } from '../../scene/vee';
import type { EngineModel } from '..';
import { VTR1000F_LAYOUT } from './layout';
import { VTR1000F } from './spec';

export const vtr1000f: EngineModel = {
  spec: VTR1000F,
  label: 'VTR1000F',
  views: {
    whole: { from: [5.8, 5.8, 22.4], at: [-3.9, 1, 0] },
    covers: { from: [5.4, 6.4, 13.2], at: [0, 1.7, 0] },
    xray: { from: [6.6, 4.2, 12.6], at: [0.2, 1.7, 0] },
    clutch: { from: [1.6, 2.2, 6.6], at: [-1.1, 0.05, 1.4] },
    valves: { from: [1.6, 4.4, 9.4], at: [0.7, 2.15, 0] },
    carbs: { from: [-1.6, 5.6, 9.4], at: [0.8, 3.3, 0] },
    bottom: { from: [5.6, 3.8, 8.4], at: [0.2, 0.9, 0] },
    gas: { from: [2.2, 3.6, 16], at: [-0.9, 1.6, 0] },
    cooling: { from: [9.4, 4.8, -9.6], at: [0.6, 1.4, 0] },
  },
  build: () => buildEngine(VTR1000F, VTR1000F_LAYOUT, { ...BUILDERS, airbox: buildVeeAirbox, radiator: buildSideRadiators }, {
    upperCase: { note: 'One casting: both cylinders of the V, the water jackets and the top half of every main bearing.' },
    rearBrake: { data: [['Disc', `${VTR1000F_LAYOUT.REAR.brake.dia} mm (estimated)`]] },
    oilPan: { data: [['Oil change', '3.7 l'], ['With filter', '3.9 l'], ['Dry engine', '4.5 l'], ['Oil', '10W-40']] },
    oilFilter: { note: 'Spin-on cartridge at the front of the engine, next to the starter (estimated).', data: undefined },
    crank: {
      note: 'One pin, and both rods share it side by side. With the cylinders at 90° one piston is at full speed whenever the other stops, so the main shake cancels and it needs no balancer.',
      data: [['Angle between cylinders', '90°'], ['Main bearings', '2, plain (estimated)'], ['Firing gaps', '270° and 450°']],
    },
    oilPump: { data: [['Drive', 'Chain, tooth counts estimated']] },
    pistons: { note: '98 mm across and only 66 mm of travel. Four valve pockets: if a valve is late getting out of the way, this is what it meets.' },
    valves: { data: [['Intake clearance', '0.16 mm, cold'], ['Exhaust clearance', '0.31 mm, cold'], ['Tolerance', '± 0.03 mm (estimated)'], ['Springs', 'Two per valve, drawn as one (estimated)'], ['Shims', '0.025 mm steps']] },
    camshafts: { note: 'Intake on the side of the valley, exhaust on the outside, both at half crank speed.' },
    camCaps: { data: undefined },
    'camChain.front': { note: 'Runs up the left side of the front cylinder, behind the flywheel. The rear cylinder has its own on the right.' },
    'camChain.rear': { note: 'Runs up the right side of the rear cylinder, behind the clutch. The front cylinder has its own on the left.' },
    tensioner: { note: 'A spring-loaded plunger pushes the slipper blade against the slack run. Its place in the valley is estimated.' },
    plugs: { data: [['Type', 'NGK DPR9EVX-9'], ['Gap', '0.8 to 0.9 mm'], ['Torque', '14 Nm']] },
    plugLeads: { data: [['Ignition', 'Digital transistorised (estimated)'], ['Timing at idle', '15° before top'], ['Cylinder 1', 'Front']] },
    rightCover: { note: 'Hides the clutch, the primary drive and the ignition pulse rotor.' },
    lifterPlate: {
      note: 'The springs pull the inner pressure plate outwards against the pack. Fluid from the lever pushes this plate in and lets the pack go.',
      data: [['Springs', '5 (estimated)'], ['Free length', '49.6 mm'], ['Release', 'Hydraulic']],
    },
    plates: {
      note: 'Friction plates turn with the basket, steels with the centre. Ten and nine give twenty rubbing faces.',
      data: [['Friction plates', '10'], ['Steel plates', '9'], ['Thickness, new', '3.72 to 3.88 mm'], ['Wear limit', '3.5 mm']],
    },
    pressurePlate: { note: 'Squeezes the pack from behind, with posts reaching out through the centre to the springs.' },
    basket: { data: [['Gear', '74 teeth'], ['Ratio', VTR1000F.primary.toFixed(3)]] },
    pulseRotor: { note: 'Points on its rim sweep past a pickup and tell the ignition box where the crank is. Their number is estimated.' },
    leftCover: { data: undefined },
    starterGears: { data: [['Driven gear', `${VTR1000F.teeth.starterDriven} teeth (estimated)`], ['Reduction', 'About 22 : 1 (estimated)']] },
    starterMotor: { note: 'Tucked in low at the front, under the front cylinder. You reach it from below.', first: ['headers'], pull: [120, -120, 0] },
    'carbs.front': {
      note: 'One 48 mm constant-velocity carburettor per cylinder. Your hand opens only the butterfly; engine vacuum decides how far the slide lifts.',
      data: [['Bore', '48 mm'], ['Main jet', '#175'], ['Slow jet', '#45'], ['Pilot screw', '1 5/8 turns out'], ['Float level', '16.6 mm']],
    },
    'carbs.rear': {
      note: 'Same as the front one but for its main jet. The rear cylinder breathes a little differently, so Honda gave it a bigger one. The simulator uses the front figure for both.',
      data: [['Bore', '48 mm'], ['Main jet', '#178'], ['Slow jet', '#45'], ['Pilot screw', '1 5/8 turns out'], ['Float level', '16.6 mm']],
    },
    headers: { note: 'Two big pipes. The pulses come 270° and then 450° apart, which gives a V-twin its lope: da-dum, da-dum.' },
    silencer: { name: 'Silencers', note: 'One on each side. Baffles and packing knock the edge off each pulse, and there is plenty of edge.' },
    radiator: { data: [['Coolant', '2.86 l']] },
    thermostat: { data: [['Opens', '73 to 77 °C'], ['Fully open', '90 °C']] },
    jacketPipe: { note: 'Feeds the water jacket of the front cylinder.' },
  }),
};
