import { cylName, type Side } from '../sim/spec';
import { stockTune } from '../sim/tune';
import { adjusters, lashAdjusters, lashState, type Adjuster, type LashAdjuster } from './adjusters';
import type { App } from './app';
import { h, keep, onHold, refresh, segmented, text } from './dom';

function stepper(app: App, a: Adjuster, compact = false): HTMLElement {
  const tune = () => app.bench.engine.tune;
  const standard = a.get(stockTune(app.bench.def.spec));
  const nudge = (d: number) => () => {
    const v = a.get(tune()) + d * a.step;
    a.set(tune(), Math.min(a.max, Math.max(a.min, Math.round(v * 1e6) / 1e6)));
    refresh();
  };
  const minus = h('button', { type: 'button', textContent: '−', aria: { label: `${a.label}: less` } });
  const plus = h('button', { type: 'button', textContent: '+', aria: { label: `${a.label}: more` } });
  onHold(minus, nudge(-1));
  onHold(plus, nudge(1));
  keep(() => {
    minus.disabled = a.get(tune()) <= a.min + 1e-9;
    plus.disabled = a.get(tune()) >= a.max - 1e-9;
  });
  const control = a.options
    ? segmented(a.label, a.options.map((o, i) => [i, o] as [number, string]), { get: () => a.get(tune()), set: (v) => a.set(tune(), v) })
    : h('div', { className: 'stepper' }, minus, text(() => a.show(a.get(tune())), 'num'), plus);
  if (compact) return control;
  const row = h('div', { className: a.options ? 'adjuster wide' : 'adjuster', onpointerenter: () => app.point(a.part), onpointerleave: () => app.point(null) }, h('span', { textContent: a.label }), control);
  keep(() => {
    const changed = Math.abs(a.get(tune()) - standard) > 1e-6;
    row.classList.toggle('changed', changed);
    row.title = changed && !a.options ? `Standard is ${a.show(standard)}` : '';
  });
  return row;
}

function valves(app: App): HTMLElement {
  const b = app.bench;
  const { spec } = b.def;
  const { lash, fireAt, pair } = spec;
  const all = lashAdjusters(spec);
  const cell = (v: LashAdjuster) => {
    const box = h('div', { className: 'lash', onpointerenter: () => app.point('valves'), onpointerleave: () => app.point(null) },
      stepper(app, v, true),
      text(() => {
        const s = lashState(lash[v.side], v.get(b.engine.tune));
        const hot = b.engine.hotLash(v.c, v.side, v.k);
        return `${s === 'ok' ? 'in spec' : s}, ${hot <= 0 ? 'held open' : `${hot.toFixed(2)} now`}`;
      }, 'state'));
    keep(() => {
      box.dataset.state = lashState(lash[v.side], v.get(b.engine.tune));
      box.dataset.open = String(b.engine.hotLash(v.c, v.side, v.k) <= 0);
    });
    return box;
  };
  const side = (label: string, c: number, s: Side) => [
    h('div', { className: 'lash-side' }, h('strong', { textContent: label }), h('span', { textContent: `${lash[s].nominal.toFixed(2)} ± ${lash[s].tol}` })),
    ...all.filter((v) => v.c === c && v.side === s).map(cell),
  ];
  const bring = (c: number) => (fireAt.length > 1 ? `Bring cylinder ${c + 1} to the top` : 'Bring the piston to the top');
  const turn = (c: number) => h('button', { type: 'button', className: 'plain', textContent: fireAt.length > 2 ? `${c + 1}` : bring(c), aria: { label: bring(c) }, onclick: () => {
    if (b.engine.omega !== 0) return app.tell('Stop the engine first, then turn the crank by hand.');
    app.show('valves');
    b.turnTo(fireAt[c]);
  } });
  return h('div', { className: 'valves' },
    ...fireAt.map((_, c) => h('div', { className: pair.length > 1 ? 'lash-grid' : 'lash-grid single' },
      fireAt.length > 1 ? h('h4', { textContent: cylName(spec, c).replace('c', 'C') }) : null,
      ...side('Intake', c, 'in'),
      ...side('Exhaust', c, 'ex'))),
    h('div', { className: 'row' }, fireAt.length > 2 ? 'Bring to the top: cylinder' : null, ...fireAt.map((_, c) => turn(c))));
}

export function adjustTab(app: App): HTMLElement {
  const see = (view: string) => h('button', { type: 'button', className: 'link', textContent: 'Show me', onclick: (e) => (e.preventDefault(), app.show(view)) });
  const section = (label: string, note: string, view: string, open: boolean, ...kids: Node[]) =>
    h('details', { open }, h('summary', {}, h('span', { textContent: label }), see(view)), h('p', { className: 'quiet', textContent: note }), ...kids);
  const reset = h('button', { type: 'button', className: 'plain', textContent: 'Everything back to standard', onclick: () => {
    app.bench.engine.tune = stockTune(app.bench.def.spec);
    refresh();
  } });
  const { shimStep, est, screws } = app.bench.def.spec;
  return h('div', { className: 'tab-body' },
    section('Valve clearances', `In mm, measured cold. ${screws ? 'Set with a screw and lock nut on each rocker.' : `One shim step is ${shimStep}.`} They close up as the engine heats.${est?.includes('lash') ? ' Standard figures are estimated.' : ''}`, 'valves', true, valves(app)),
    ...Object.values(adjusters(app.bench.def.spec)).map((g, i) => section(g.label, g.note, g.view, i === 0, ...g.items.map((a) => stepper(app, a)))),
    h('div', { className: 'row end' }, reset));
}
