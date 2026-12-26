import { buildEngine } from '../../scene/model';
import type { EngineModel } from '..';
import { CB500_LAYOUT } from './layout';
import { CB500 } from './spec';

export const cb500: EngineModel = {
  spec: CB500,
  label: 'CB500',
  build: () => buildEngine(CB500, CB500_LAYOUT, undefined, {
    plates: { data: [['Friction plates', '7 (from the parts drawing)'], ['Steel plates', '6'], ['Wear limit', '2.6 mm (estimated)']] },
    chain: { data: [['Size', '525'], ['Links', `${CB500.chain!.links} (estimated)`]] },
    rearBrake: { data: [['Drum', `${CB500_LAYOUT.REAR.brake.dia} mm (estimated)`]] },
  }),
};
