/** Bare viewer for eyeballing geometry: window.pose(...) then screenshot. ?engine=<id> picks the engine. */
import { ENGINES } from '../src/engines';
import type { EngineId } from '../src/engines/specs';
import { Engine } from '../src/sim/engine';
import type { View } from '../src/scene/assembly';
import { Flows } from '../src/scene/flows';
import { MM, Stage, stand } from '../src/scene/stage';
import { viewsOf } from '../src/ui/views';

const stage = new Stage(document.getElementById('c') as HTMLCanvasElement);
stage.resize({ left: 0, right: 0, top: 0, bottom: 0 });
const def = ENGINES[(new URLSearchParams(location.search).get('engine') ?? 'cb500') as EngineId];
const model = def.build();
model.root.scale.setScalar(MM);
stage.scene.add(model.root, stand(model.L.PROPS));
const flows = new Flows(model);
const engine = new Engine(def.spec);
engine.preheat();
Object.assign(window, {
  parts: [...model.parts.keys()],
  pose(o: { view?: string; from: [number, number, number]; at: [number, number, number]; off?: string[]; ghost?: string[]; only?: string[]; deg?: number; lift?: number; magnify?: number; ratio?: number; gear?: number; foot?: number; brake?: number }) {
    const preset = o.view ? viewsOf(def)[o.view] : null;
    for (const p of model.parts.values()) {
      const named = (list?: string[]) => list?.includes(p.spec.id) || list?.includes(p.base);
      p.look = preset ? preset.look(p) : o.only ? (named(o.only) ? 'solid' : 'off') : named(o.off) ? 'off' : named(o.ghost) ? 'ghost' : 'solid';
      for (let i = 0; i < 60; i++) p.step(0.1);
      p.paint();
    }
    const deg = o.deg ?? 40;
    const v: View = {
      crank: (deg * Math.PI) / 180, theta: deg % 720, clutch: 0.3, lift: o.lift ?? 0, clutchLever: o.lift ? 1 : 0, wear: 0, slides: def.spec.fireAt.map((_, c) => (c % 2 ? 20 : 4)), fly: def.spec.fireAt.map((_, c) => (c % 2 ? 0.9 : 0.1)), fuel: 13.7,
      lash: (_c, s) => def.spec.lash[s].nominal, balancerSlip: 0, allValves: !def.spec.vtec, ratio: o.ratio ?? def.spec.cvt?.low ?? def.spec.primary, pulley: 0.4, output: 0.5, wheel: 0.5 / def.spec.finalDrive, drum: o.gear ? o.gear - 1 : 0.5, foot: o.foot ?? 0, brake: o.brake ?? 0, shoes: 0.6, starter: 0, fan: 0.4, thermostat: 0.3, magnify: o.magnify ?? preset?.magnify ?? 1,
    };
    if (o.gear) v.clutch += model.dogs(o.gear, v.clutch, -v.output);
    for (const f of model.animate) f(v);
    flows.update(engine, v, 0, 0, 700);
    stage.look(o.from ?? preset!.from, o.at ?? preset!.at, false);
    stage.render(0.016);
    return stage.renderer.info.render;
  },
});
document.title = 'ready';
