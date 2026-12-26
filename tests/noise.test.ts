import { describe, expect, it } from 'vitest';
import { synthState } from '../src/audio/state';
import { Synth } from '../src/audio/synth';
import { SPECS } from '../src/engines/specs';
import type { Engine } from '../src/sim/engine';
import type { EngineSpec } from '../src/sim/spec';
import { EVERY, on, warm as start, withFault as startWith } from './helpers';

const SR = 48000;
const BINS = 72;

/** Loudness above 5 kHz over the cycle, dB against the median, in 10° bins. */
function heard(e: Engine, seconds: number): number[] {
  const synth = new Synth(SR);
  const block = new Float32Array(16);
  const sum = new Float64Array(BINS);
  const n = new Float64Array(BINS);
  let [a, b] = [0, 0];
  for (let f = 0; f < seconds * 60; f++) {
    e.advanceTime(1 / 60);
    e.events.length = 0;
    synth.update(synthState(e, 0.8, 0));
    for (let i = 0; i < 800; i += 16) {
      synth.render(block);
      const bin = Math.floor((synth.angle / 720) * BINS) % BINS;
      for (const x of block) {
        // Second difference: a crude high-pass that leaves the ticks and drops the exhaust.
        const d = x - 2 * a + b;
        [b, a] = [a, x];
        if (f > 30) (sum[bin] += Math.log(d * d + 1e-12)), n[bin]++;
      }
    }
  }
  const dB = Array.from(sum, (s, i) => (4.343 * s) / n[i]);
  const mid = [...dB].sort((p, q) => p - q)[BINS / 2];
  return dB.map((v) => v - mid);
}

describe.each(EVERY)('%s', (_, spec: EngineSpec) => {
  describe('cam chain', () => {
    it('is quiet on a healthy engine', () => {
      expect(synthState(start(undefined, spec), 1, 0).slaps).toEqual([]);
    });
    it('snaps tight where the valve springs stop pushing the cams ahead', () => {
      const e = startWith('camChain', spec);
      const { slaps } = synthState(e, 1, 0);
      expect(slaps.length).toBeGreaterThan(0);
      for (const s of slaps) expect(s.at).toBeGreaterThanOrEqual(0), expect(s.at).toBeLessThan(720), expect(s.amp).toBeGreaterThan(0);
    });
    it('is hushed by cold, thick oil', () => {
      const e = startWith('camChain', spec);
      const loud = Math.max(...synthState(e, 1, 0).slaps.map((s) => s.amp));
      e.tOil = 293;
      expect(Math.max(...synthState(e, 1, 0).slaps.map((s) => s.amp))).toBeLessThan(0.6 * loud);
    });
  });
});

// Measured on the owner's own CB500, see docs/noise-hunt.
it.runIf(on(SPECS.cb500))('a tired tensioner ticks once per cycle, where a real one was recorded', () => {
  const dB = heard(startWith('camChain'), 6);
  const top = dB.indexOf(Math.max(...dB));
  expect(top * 10 + 5).toBeGreaterThan(550);
  expect(top * 10 + 5).toBeLessThan(600);
  expect(dB[top]).toBeGreaterThan(9);
  const rest = dB.filter((_, i) => Math.abs(i - top) > 6);
  expect(dB[top] - Math.max(...rest)).toBeGreaterThan(5);
});
