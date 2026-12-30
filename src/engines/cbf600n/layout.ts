import { layout } from '../../scene/layout';
import type { P3 } from '../../scene/kit';
import { F3_BASICS, f3Shapes } from '../cbr600f3/layout';
import { CBF600N } from './spec';

/*
 * The F3's castings, so its positions too. What hangs on them is this bike's own: airbox, exhaust, chain, brake,
 * and an oil filter that sits straight on the case because there is no oil cooler behind it. All of it est.
 */

/** Pipes 1 and 4 share a catalyst, 2 and 3 the other. Middle of each where it starts and where it ends. */
export const CATS: [P3, P3][] = [[[44, -177, -22], [-62, -177, -4]], [[44, -177, 38], [-62, -177, 46]]];
const COLLECTOR: P3 = [-128, -175, 34];

/** Half its width, and how far the outer tubes lean in to reach it. */
export const AIRBOX = { half: 112, toe: 0.78 };

export const CBF600N_LAYOUT = layout(CBF600N, F3_BASICS, (m) => {
  const f3 = f3Shapes(m);
  const { CYL_Z, up } = m;
  /** Down the front, past the filter, and in under the pan to the catalyst it shares. */
  const down: P3[][] = [
    [[178, 16, -102], [175, -50, -94], [158, -112, -86], [122, -154, -70], [84, -174, -42]],
    [[178, 16, -46], [175, -50, -53], [160, -112, -51], [128, -157, -28], [88, -175, 14]],
    [[178, 16, 45], [175, -50, 53], [158, -112, 55], [122, -154, 56], [84, -174, 50]],
    // Crosses in front of its neighbours to join number one.
    [[188, 20, 102], [202, -44, 94], [200, -112, 62], [166, -178, 10], [104, -202, -14]],
  ];
  return {
    ...f3,
    FILTER: [62.5, -60.1],
    COLLECTOR,
    REAR: { ...f3.REAR, brake: { kind: 'disc', dia: 240 } },
    ROUTES: {
      ...f3.ROUTES,
      header: CYL_Z.map((z, c): P3[] => {
        const [ex, ey] = up(70, 189);
        const [from, to] = CATS[c === 0 || c === 3 ? 0 : 1];
        return [[ex, ey, z], [166, 70, z], ...down[c], from, to, COLLECTOR];
      }),
      outlets: [{ tail: [COLLECTOR, [-196, -164, 74], [-282, -134, 126], [-344, -104, 154]], can: [[-344, -104, 154], [-752, 42, 204]] }],
      air: (z) => [[-384, 350, 0], [-320, 346, 0], [-226, 322, z * 0.4], [-124, 294, z * AIRBOX.toe]],
      oil: f3.ROUTES.oil.map((p): P3 => (p[0] === 128 ? [107, -83, 0] : p[0] === 86 ? [65, -53, 0] : p)),
      smoke: [[-758, 44, 204], [-870, 92, 214], [-980, 182, 208], [-1080, 332, 224]],
    },
  };
});
