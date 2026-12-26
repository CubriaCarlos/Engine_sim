// ENGINE=<id> picks the engine, cb500 if left out.
import { SPECS, type EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import { FAULTS, faultsOf } from '../src/sim/tune';
const SPEC = SPECS[(process.env.ENGINE ?? 'cb500') as EngineId];
const run = (e: Engine, s: number) => { for (let i = 0; i < s * 60; i++) { e.advanceTime(1 / 60); e.events.length = 0; } };
const start = (warm = true, choke = 0, prep: (e: Engine) => void = () => {}) => {
  const e = new Engine(SPEC); prep(e); if (warm) e.preheat(); e.controls.choke = choke;
  e.controls.starter = true; let t = 0; while (t < 6 && !(e.running && e.rpm > 800)) { run(e, 0.1); t += 0.1; }
  e.controls.starter = false; (e as any).cranked = t; return e;
};
const show = (l: string, e: Engine) => console.log(l.padEnd(24), `rpm ${e.rpm.toFixed(0)}`.padEnd(11), `T ${e.torque.toFixed(1)}`.padEnd(9), `kW ${(e.power / 1000).toFixed(1)}`.padEnd(9),
  e.cyl.map((c) => `[afr ${c.afr.toFixed(1)} ve ${c.ve.toFixed(2)} pk ${(c.lastPeak / 1e5).toFixed(0)}@${c.lastPeakAt.toFixed(0)} mis ${c.misfire.toFixed(2)} imep ${(c.imep / 1e5).toFixed(1)} sl ${(c.slide * 1000).toFixed(1)} port ${(c.portP / 1e3).toFixed(0)} egt ${c.egt.toFixed(0)} dur ${c.burnDur.toFixed(0)}]`).join(' '), `shake ${e.shake.toFixed(1)} cool ${(e.tCool - 273).toFixed(0)}`, `crank ${(e as any).cranked?.toFixed(1)}s`);
const w = process.argv[2] ?? 'all';
const REV = SPEC.redline - 1500;
if (w === 'all' || w === 'idle') { const e = start(); show('after start', e); run(e, 3); show('warm idle', e); run(e, 4); show('warm idle +4', e); e.controls.throttle = 1; let t = 0; while (e.rpm < REV && t < 4) { run(e, 1 / 60); t += 1 / 60; } console.log(`free rev to ${REV}:`, t.toFixed(2)); run(e, 1); show('limiter', e); e.controls.throttle = 0; run(e, 5); show('back to idle', e); }
if (w === 'all' || w === 'cold') { const e = start(false, 1); show('cold start choke', e); run(e, 3); show('cold choke +3', e); run(e, 60); show('+63s choke still on', e); e.controls.choke = 0; run(e, 5); show('choke off', e); show('cold no choke', start(false, 0)); }
if (w === 'all' || w === 'power') for (const b of [3, 2, 1.4, 1, .8, .65, .5, .4, .3]) { const e = start(); e.controls.throttle = 1; e.controls.load = 'dyno'; e.controls.brake = b; run(e, 4); show(`WOT dyno ${b}`, e); }
if (w === 'faults') for (const [k, f] of faultsOf(SPEC)) { const e = start(true, 0, (x) => f.apply(x.tune, SPEC)); run(e, 4); show(k, e); e.controls.throttle = 0.12; run(e, 3); show('   part throttle', e); }
if (w === 'idlemap') for (const s of [0, 1, 2, 3, 4, 5]) { const e = start(true, 0, (x) => { x.tune.idleScrew = s; }); run(e, 6); show(`screw ${s}`, e); }
if (w === 'heat') { for (const [l, thr, load, br] of [['idle', 0, 'free', 0], ['dyno WOT', 1, 'dyno', 0.5]] as const) { const e = start(); e.thermalSpeed = 40; e.controls.throttle = thr; e.controls.load = load; e.controls.brake = br; for (let i = 0; i < 4; i++) { run(e, 5); show(l, e); console.log('   rad', (e.tRad - 273).toFixed(0), 'oil', (e.tOil - 273).toFixed(0), 'stat', e.thermostatOpen.toFixed(2), 'fan', e.fanOn); } } }
if (w === 'dbg') {
  for (const k of ['leanIdle', 'rich', 'slip']) { const e = start(true, 0, (x) => FAULTS[k].apply(x.tune, SPEC)); run(e, 3); show(k + ' idle', e); e.controls.throttle = 1; e.controls.load = 'dyno'; e.controls.brake = k === 'slip' ? 0.8 : 0.5; for (const t of [1, 2, 3]) { run(e, t); show(`  ${k} WOT`, e); console.log('  cap', e.clutchCapacity.toFixed(0), 'slip', (e.omega / SPEC.primary - e.shaft).toFixed(0), 'Tcl', e.clutchTemp.toFixed(0), 'smoke', e.smoke.toFixed(2), 'plug', e.cyl[0].plugColour.toFixed(2), 'soot', e.cyl[0].soot.toFixed(2)); } }
  const e = start(); run(e, 3); e.controls.clutch = 1; run(e, 3); Object.assign(e.controls, { load: 'road', gear: 1 }); run(e, 0.5); console.log('shaft before dump', e.shaft.toFixed(1)); e.controls.clutch = 0; for (let i = 0; i < 12; i++) { run(e, 0.05); console.log(e.rpm.toFixed(0), (e.omega * 9.549).toFixed(0), e.shaft.toFixed(1), e.running); }
}
