import { BUILDERS, buildEngine } from '../../scene/model';
import type { EngineModel } from '..';
import { cbr600f3, F3_TEXT } from '../cbr600f3';
import { CBF600N_LAYOUT } from './layout';
import { buildCatalysts, buildHornetAirbox } from './parts';
import { CBF600N } from './spec';

const { jets, teeth, chain } = CBF600N;

export const cbf600n: EngineModel = {
  spec: CBF600N,
  label: 'CBF600N',
  views: { ...cbr600f3.views, carbs: { from: [-4.8, 3.9, 5.6], at: [-0.9, 2.4, 0] } },
  // The bottom end is the F3's, so its wording holds too, down to where something differs.
  build: () => buildEngine(CBF600N, CBF600N_LAYOUT, { ...BUILDERS, airbox: buildHornetAirbox, exhaust: buildCatalysts }, {
    ...F3_TEXT,
    oilPan: { data: [['Oil change', '3.5 l'], ['With filter', '3.8 l'], ['Oil', '10W-40']] },
    oilFilter: { note: 'Spin-on cartridge at the front of the engine, straight on the case: this one has no oil cooler. The header pipes pass either side of it.', data: undefined },
    oilPump: { data: [['Drive', `Chain, ${teeth.oilPumpDrive} teeth driving ${teeth.oilPumpDriven}`]] },
    pistons: { note: 'The CBR600F3’s bore and stroke with a little less compression. It is asked for 1,800 rpm less, so it has an easier life.' },
    valves: { data: [['Intake clearance', '0.16 ± 0.03 mm, cold'], ['Exhaust clearance', '0.22 ± 0.03 mm, cold'], ['Springs', 'Two per valve, drawn as one (estimated)'], ['Shims', '0.025 mm steps']] },
    camshafts: { note: 'Milder than the CBR600F3’s and the Hornet’s: they trade power at the top for pull in the middle. Intake at the back, exhaust at the front, turned by a chain at the right-hand end.' },
    camChain: { data: [['Sprockets', `${teeth.crankSprocket} : ${teeth.camSprocket}`], ['Links', '116']], note: 'Runs up the right-hand end of the engine, outside cylinder 4.' },
    plugs: { data: [['Type', 'NGK CR9EH-9'], ['Gap', '0.9 mm']] },
    plugLeads: { ...F3_TEXT.plugLeads, data: [['Ignition', 'Digital transistorised'], ['Firing order', '1-2-4-3'], ['Coils', '2 (estimated)']] },
    carbs: {
      note: 'Four constant-velocity Keihin VPs on one rail, 2 mm smaller than the CBR600F3’s. Two have a #102 main jet and two a #105. The simulator uses #102 for all four.',
      data: [['Bore', '34 mm'], ['Main jets', '#102 and #105'], ['Slow jet', `#${jets!.slowJet}`], ['Pilot screw', `${jets!.pilotTurns} turns out (estimated)`], ['Float level', `${jets!.floatLevel} mm (estimated)`]],
    },
    headers: { note: 'Four into two into one. A catalyst sits where each pair of pipes meets, which is part of why it makes less power than a CBR600F3. Which cylinders share a pipe is estimated.' },
    silencer: { note: 'Baffles, and a third catalyst. Remove it and apologise to the neighbours.' },
    radiator: { data: [['Coolant', '2.35 l']] },
    thermostat: { data: [['Opens', '80 to 84 °C (from the Hornet)'], ['Fully open', '95 °C (from the Hornet)']] },
    chain: { data: [['Size', `${chain!.size}`], ['Links', `${chain!.links}`]] },
  }),
};
