import code from 'virtual:synth-worklet';
import type { SynthHit, SynthState } from './synth';

/** Browsers only allow sound after a click or key press, so `start` is called from one. */
export class Player {
  volume = 0.7;
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;

  async start(): Promise<void> {
    if (this.ctx) return this.ctx.resume();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    // Not a blob: a page opened from disk has no origin, and browsers refuse blob worklets there.
    await ctx.audioWorklet.addModule(`data:text/javascript,${encodeURIComponent(code)}`);
    this.node = new AudioWorkletNode(ctx, 'engine', { numberOfInputs: 0, outputChannelCount: [2] });
    this.node.connect(ctx.destination);
  }

  pause(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  get live(): boolean {
    return this.node !== null && this.ctx?.state === 'running';
  }

  update(state: SynthState): void {
    this.node?.port.postMessage({ state });
  }

  hit(hit: SynthHit): void {
    this.node?.port.postMessage({ hit });
  }
}
