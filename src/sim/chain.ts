import type { Cams } from './cam';
import { DEG, type EngineSpec, type Side } from './spec';

/** A moment in the cycle when a slack cam chain snaps tight, and how hard the cams were running ahead of it, 1 being the worst. */
export interface Snap { at: number; push: number }

/** Valve spring preload in N and rate in N/mm, estimated. Only the ratio between the two counts. */
const PRELOAD = 180;
const RATE = 30;

/**
 * Once a valve is past full lift, its spring shoves the cam ahead of the chain that drives it. If the tensioner lets go, the
 * chain hangs slack until the next lobe starts to push back, and then snaps tight. Works out where that happens, for each chain.
 */
export function chainSnaps({ fireAt, lean, lash }: EngineSpec, cams: Cams): Snap[] {
  const torque = (c: number, side: Side, deg: number): number => {
    const lift = (d: number) => cams.valveLift(side, (((d - fireAt[c]) % 720) + 720) % 720, lash[side].nominal);
    const l = lift(deg);
    return l > 0 ? ((PRELOAD + RATE * l) * (lift(deg + 1) - lift(deg - 1))) / (2 * DEG) : 0;
  };
  const snaps = [...new Set(lean)].flatMap((row) => {
    const load = Array.from({ length: 720 }, (_, deg) =>
      lean.reduce((sum, l, c) => (l === row ? sum + torque(c, 'in', deg) + torque(c, 'ex', deg) : sum), 0));
    const found: Snap[] = [];
    // Starts with the chain pulling, so that no overrun is cut in two.
    const from = load.findIndex((v) => v > 0);
    let push = 0;
    for (let i = from; i <= from + 720; i++) {
      const v = load[i % 720];
      if (v < 0) push = Math.max(push, -v);
      else if (v > 0 && push > 0) {
        found.push({ at: i % 720, push });
        push = 0;
      }
    }
    return found;
  });
  const worst = Math.max(...snaps.map((s) => s.push));
  return snaps.map((s) => ({ at: s.at, push: s.push / worst }));
}
