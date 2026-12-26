import { buildExhaust, buildRadiator } from '../../scene/around';
import { buildInjection } from '../../scene/injection';
import { buildEngine } from '../../scene/model';
import { only } from '../../ui/views';
import type { EngineModel } from '..';
import { PS125I_LAYOUT } from './layout';
import { buildAirbox, buildBeltDrive, buildCases, buildCooling, buildCrank, buildRightSide, buildTopEnd, buildWheel } from './parts';
import { PS125I } from './spec';

export const ps125i: EngineModel = {
  spec: PS125I,
  label: 'PS125i',
  systems: { intake: 'Intake and injection', left: 'Belt drive and final gears', right: 'Alternator, starter and pump', drive: 'Back wheel' },
  views: {
    whole: { from: [4.8, 4.4, 16.4], at: [-0.8, 0.1, 0] },
    covers: { from: [4.4, 3.8, 8.6], at: [-0.2, 0.4, 0] },
    xray: { from: [3.4, 3.2, 9], at: [-0.5, 0.3, 0] },
    clutch: { label: 'Belt drive', from: [0.7, 2, -6.4], at: [-1.2, 0.1, -1], look: only(['leftCover', 'airbox', 'filter']) },
    valves: { from: [5.6, 2.7, 2.6], at: [2.1, 0.4, 0] },
    carbs: { label: 'Throttle body', from: [3.6, 2.9, 5.4], at: [0.9, 1.1, 0] },
    bottom: { from: [3.4, 2.3, 5], at: [0.5, 0.2, 0] },
    gas: { from: [1.8, 2.4, 10.4], at: [-0.7, 0.4, 0] },
    cooling: { from: [6.4, 3, 6.6], at: [1.4, 0.4, 0] },
    gearbox: { label: 'Final gears', from: [-1.4, 2.2, 5.4], at: [-2.9, 0, -0.2], look: only(['silencer', 'rearWheel', 'rearBrake', 'gearCover']) },
    rear: { label: 'Back wheel', from: [-6.8, 2.8, 9], at: [-3, 0, 0] },
  },
  build: () => buildEngine(PS125I, PS125I_LAYOUT, {
    cases: buildCases, crank: buildCrank, top: buildTopEnd, belt: buildBeltDrive, right: buildRightSide,
    airbox: buildAirbox, injection: buildInjection, exhaust: buildExhaust, radiator: buildRadiator, cooling: buildCooling, wheel: buildWheel,
  }, {
    pistons: { name: 'Piston and connecting rod', first: ['barrel'], note: 'Slides out once the cylinder is off. The rod stays with the crank on the real thing.', data: [['Piston', '52.4 mm, 3 rings'], ['Compression', '11:1'], ['Pressure when cranking', '13.7 bar']] },
    boots: { name: 'Intake boot', note: 'A rubber stub between throttle body and head. When it splits, air sneaks in that nothing metered and the engine runs lean.' },
    carbs: { name: 'Throttle body', note: 'A plain tube with a butterfly in it. No slide, no jets: it only lets air in, and the computer works out the petrol.', data: [['Bore', '26 mm']] },
    injectors: { note: 'A solenoid valve with petrol waiting behind it under pressure. The computer decides how many thousandths of a second to hold it open.' },
    headers: { name: 'Exhaust pipe', note: 'One pipe, one pulse every two turns. Nothing to blend with, so you hear every single one.' },
    silencer: { note: 'Big for a small engine: one pulse at a time is hard to quieten.' },
    radiator: { note: 'Behind the front wheel, at the far end of two long hoses.', data: [['Coolant', '0.95 l']] },
    thermostat: { data: [['Opens', '80 to 84 °C'], ['Fully open', '95 °C']] },
  }),
};
