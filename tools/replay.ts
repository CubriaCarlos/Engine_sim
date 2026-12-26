// Rides a CB500 through a list of engine speeds and records it: cold start, choke off at 60 s, clutch lever in throughout.
// CHOKE (0.4) is how far the choke is out and WARM (5) how many times faster than life it warms up. Full choke at the usual 10 floods it.
// bash tools/run.sh replay <speeds.json: {dt, rpm[]}> <out.wav> [tensioner wear 0..1] [loose:<cyl><in|ex>:<mm> ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { SPECS, type EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import { Synth } from '../src/audio/synth';
import { synthState } from '../src/audio/state';
const [, , list, out, wear = '0', ...loose] = process.argv;
const { dt, rpm } = JSON.parse(readFileSync(list, 'utf8')) as { dt: number; rpm: number[] };
const SR = 48000; const START = 6.1; const CHOKE_OFF = 60; const e = new Engine(SPECS[(process.env.ENGINE ?? 'cb500') as EngineId]);
e.tune.chainWear = Number(wear); e.controls.clutch = 1; const CHOKE = Number(process.env.CHOKE ?? 0.4); e.thermalSpeed = Number(process.env.WARM ?? 5);
for (const [, cyl, side, mm] of loose.flatMap((l) => [...l.matchAll(/^loose:(\d)(in|ex):([\d.]+)$/g)])) e.tune.lash[Number(cyl) - 1][side as 'in' | 'ex'].fill(Number(mm));
const N = Math.floor(rpm.length * dt * 60) * 800; const all = new Float32Array(N); const synth = new Synth(SR); let sum = 0; let miss = 0; let n = 0; let stalls = 0; const log: string[] = [];
for (let f = 0; f < N / 800; f++) {
  const t = f / 60; const want = rpm[Math.min(rpm.length - 1, Math.floor(t / dt))]; const { controls: c } = e;
  c.starter = t > START && !(e.running && e.rpm > 700) && t < START + 5; c.choke = CHOKE * Math.max(0, Math.min(1, (CHOKE_OFF - t) / 3));
  // A rider's hand: throttle to climb, idle screw to settle.
  const err = (want - e.rpm) / 1000;
  if (e.running && t > START + 1.5) {
    // Lets go of what it had wound on whenever the target drops away, and never winds the screw out far enough to stall.
    sum = err < -0.25 ? Math.min(sum, 0) : Math.max(-0.12, Math.min(0.5, sum + err * 0.0035)); const u = sum + err * 0.09;
    c.throttle = Math.max(0, Math.min(0.6, u)); e.tune.idleScrew = 3 + Math.max(-0.8, Math.min(0, sum) * 7);
    if (t > START + 4) { miss += Math.abs(want - e.rpm); n++; }
  }
  if (!e.running && t > START + 6) { if (!stalls) log.push(`DIED ${t.toFixed(1)}s afr ${e.cyl.map((q) => q.afr.toFixed(1)).join('/')} soot ${e.cyl.map((q) => q.soot.toFixed(2)).join('/')} head ${(e.tHead - 273).toFixed(0)}C throttle ${c.throttle.toFixed(2)}`); stalls++; }
  e.advanceTime(1 / 60);
  for (const ev of e.events) if (ev.type === 'pop' || ev.type === 'knock') synth.hit({ type: ev.type, cyl: ev.cyl, strength: ev.strength });
  e.events.length = 0; synth.update(synthState(e, 0.8, 0));
  for (let b = 0; b < 800; b += 160) synth.render(all.subarray(f * 800 + b, f * 800 + b + 160));
  if (f % 1200 === 0) log.push(`${t.toFixed(0)}s ${e.rpm.toFixed(0)}/${want} oil ${(e.tOil - 273).toFixed(0)}C`);
}
const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + N * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(N * 2, 40);
writeFileSync(out, Buffer.concat([h, Buffer.from(Int16Array.from(all, (x) => x * 32767).buffer)]));
console.log(out.split(/[\\/]/).pop(), '| off by', (miss / n).toFixed(0), 'rpm on average, stalled for', (stalls / 60).toFixed(1), 's |', log.join(' | '));
