import { SPECS } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import type { EngineSpec } from '../src/sim/spec';
import { FAULTS, type Tune } from '../src/sim/tune';

/** The engine this run is for, set by `vite.config.ts`. */
const { ENGINE } = import.meta.env;
/** For `describe.each`: a new engine gets every shared test by being in `SPECS`. */
export const EVERY = (Object.entries(SPECS) as [string, EngineSpec][]).filter(([id]) => id === ENGINE);
/** For `runIf`, on tests that belong to one engine. */
export const on = ({ id }: EngineSpec): boolean => id === ENGINE;

export const run = (e: Engine, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 60); i++) e.advanceTime(1 / 60);
};

export const average = (e: Engine, seconds: number, f: (e: Engine) => number): number => {
  const n = Math.round(seconds * 60);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    e.advanceTime(1 / 60);
    sum += f(e);
  }
  return sum / n;
};

export function crank(e: Engine, limit = 5): number {
  e.controls.starter = true;
  let t = 0;
  while (t < limit && !(e.running && e.rpm > 800)) {
    run(e, 0.1);
    t += 0.1;
  }
  e.controls.starter = false;
  return t;
}

export function warm(edit: (t: Tune, s: EngineSpec) => void = () => {}, spec: EngineSpec = SPECS.cb500): Engine {
  const e = new Engine(spec);
  edit(e.tune, spec);
  e.preheat();
  crank(e);
  run(e, 3);
  return e;
}

/** Goes wrong while it is running, as when you pick a fault on the page. */
export function withFault(id: string, spec?: EngineSpec): Engine {
  const e = warm(undefined, spec);
  FAULTS[id].apply(e.tune, e.spec);
  run(e, 3);
  return e;
}
