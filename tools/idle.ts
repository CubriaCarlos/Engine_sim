// How each fault behaves at idle when it is applied to a warm, running engine.
import { SPECS, type EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import { FAULTS, stockTune } from '../src/sim/tune';
const SPEC = SPECS[(process.env.ENGINE ?? 'cb500') as EngineId];
const run = (e: Engine, s: number, each = () => {}) => { for (let i = 0; i < s * 60; i++) { e.advanceTime(1 / 60); e.events.length = 0; each(); } };
for (const k of process.argv.slice(2)) {
  const e = new Engine(SPEC); e.preheat(); e.controls.starter = true;
  for (let t = 0; t < 5 && !(e.running && e.rpm > 800); t += 0.1) run(e, 0.1);
  e.controls.starter = false; run(e, 3); e.tune = stockTune(SPEC); FAULTS[k]?.apply(e.tune, SPEC);
  let lo = 9e9, hi = 0, dead = -1, t = 0;
  run(e, 25, () => { t += 1 / 60; if (t > 3) { lo = Math.min(lo, e.rpm); hi = Math.max(hi, e.rpm); } if (dead < 0 && !e.running) dead = t; });
  console.log(k.padEnd(12), dead >= 0 ? `stalled after ${dead.toFixed(1)} s` : `idles ${lo.toFixed(0)}-${hi.toFixed(0)}`, 'misfire', e.cyl.map((c) => c.misfire.toFixed(2)).join('/'), 'afr', e.cyl.map((c) => c.afr.toFixed(1)).join('/'));
}
