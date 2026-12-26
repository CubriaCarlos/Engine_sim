import { Synth, type SynthHit, type SynthState } from './synth';

declare const sampleRate: number;
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

type Msg = { state: SynthState } | { hit: SynthHit };

registerProcessor('engine', class extends AudioWorkletProcessor {
  private synth = new Synth(sampleRate);
  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<Msg>) => {
      if ('state' in e.data) this.synth.update(e.data.state);
      else this.synth.hit(e.data.hit);
    };
  }
  process(_: Float32Array[][], outputs: Float32Array[][]): boolean {
    const ch = outputs[0];
    this.synth.render(ch[0]);
    for (let i = 1; i < ch.length; i++) ch[i].set(ch[0]);
    return true;
  }
});
