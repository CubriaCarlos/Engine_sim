import { writeFileSync } from 'node:fs';
import { SPECS, type EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import { FAULTS } from '../src/sim/tune';
import { Synth } from '../src/audio/synth';
import { synthState } from '../src/audio/state';
const SPEC = SPECS[(process.env.ENGINE ?? 'cb500') as EngineId];
const SR = 48000; const dir = process.argv[2];
const adv = (e: Engine, s: number) => { for (let i = 0; i < s * 60; i++) { e.advanceTime(1 / 60); e.events.length = 0; } };
const cases: Record<string, (e: Engine, t: number) => void> = {
  idle: () => {}, r4000: (e) => { e.controls.throttle = 0.1; }, wot8000: (e) => { e.controls.throttle = 1; e.controls.load = 'dyno'; e.controls.brake = 0.7; },
  loose: () => {}, nosilencer: (e) => { e.fitted.silencer = false; }, start: () => {}, blip: (e, t) => { e.controls.throttle = t % 1.6 < 0.35 ? 0.45 : 0; },
};
for (const [name, f] of Object.entries(cases)) {
  const e = new Engine(SPEC); if (name === 'loose') FAULTS.looseValves.apply(e.tune, SPEC); e.preheat();
  e.controls.starter = true; if (name !== 'start') { adv(e, 1); e.controls.starter = false; f(e, 1); adv(e, 3); }
  const sy = new Synth(SR); const N = SR * 3; const all = new Float32Array(N); let k = 0;
  for (let fr = 0; fr < 180; fr++) {
    const t = fr / 60; f(e, t); if (name === 'start' && t > 0.9) e.controls.starter = false;
    e.advanceTime(1 / 60); for (const ev of e.events) if (ev.type === 'pop' || ev.type === 'knock') sy.hit(ev as any); e.events.length = 0;
    sy.update(structuredClone(synthState(e, 0.8, 0)));
    for (let b = 0; b < 800; b += 160) { sy.render(all.subarray(k, k + 160)); k += 160; }
  }
  const pcm = new Int16Array(N); for (let i = 0; i < N; i++) pcm[i] = all[i] * 32767;
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + N * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(N * 2, 40);
  writeFileSync(`${dir}/${name}.wav`, Buffer.concat([h, Buffer.from(pcm.buffer)]));
  console.log(name, 'rpm', e.rpm.toFixed(0), 'firing', ((e.rpm / 120) * SPEC.cylinders).toFixed(1), 'Hz');
}
