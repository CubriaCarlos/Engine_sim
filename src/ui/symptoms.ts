import { diagnose, type Sign } from '../sim/diagnose';
import { faultName, faultsOf, FAULTS, stockTune } from '../sim/tune';
import type { App } from './app';
import { h, keep, refresh } from './dom';

export function symptomsTab(app: App): HTMLElement {
  const b = app.bench;
  const { spec } = b.def;
  const faults = faultsOf(spec);
  let fault: string | null = null;
  let mystery = false;

  const list = h('ul', { className: 'signs' });
  let shown = '';
  keep(() => {
    const e = b.engine;
    const signs: Sign[] = [];
    if (b.missingVital) signs.push({ level: 'bad', text: `It cannot turn over without this part: ${b.missingVital.toLowerCase()}.` });
    if (b.dryOil && e.running) signs.push({ level: 'bad', text: 'No oil pressure. A real one would seize within a minute. This one is very forgiving.' });
    signs.push(...diagnose(e));
    if (mystery) signs.splice(0, signs.length, { level: 'note', text: 'No hints while there is a mystery on the bench. Look, listen, measure.' });
    if (!signs.length) signs.push({ level: 'note', text: e.running ? 'Nothing to complain about.' : 'Nothing obvious from the outside. Start it up.' });
    const key = signs.map((s) => s.text).join();
    if (key === shown) return;
    shown = key;
    list.replaceChildren(...signs.map((s) => h('li', { className: s.level, textContent: s.text })));
  });

  const set = (id: string | null, hide = false) => {
    fault = id;
    mystery = hide;
    b.engine.tune = stockTune(spec);
    if (id) FAULTS[id].apply(b.engine.tune, spec);
    refresh();
  };
  const items = faults.map(([id, f]) => {
    const btn = h('button', { type: 'button', onclick: () => set(fault === id && !mystery ? null : id) }, h('strong', { textContent: faultName(id, spec) }), h('span', { textContent: f.hint }));
    keep(() => btn.setAttribute('aria-pressed', String(!mystery && fault === id)));
    return h('li', {}, btn);
  });
  const surprise = h('button', { type: 'button', className: 'plain', onclick: () => {
    if (mystery) {
      app.tell(`It was: ${faultName(fault!, spec).toLowerCase()}.`);
      mystery = false;
    } else {
      set(faults[Math.floor(Math.random() * faults.length)][0], true);
      app.tell('Something is wrong with it now. Good luck.');
    }
    refresh();
  } });
  keep(() => (surprise.textContent = mystery ? 'I give up, tell me' : 'Surprise me with a fault'));
  const fix = h('button', { type: 'button', className: 'plain', textContent: 'Put it right', onclick: () => set(null) });
  return h('div', { className: 'tab-body' },
    h('h3', { textContent: 'What it is telling you' }), list,
    h('h3', { textContent: 'Break something' }),
    h('div', { className: 'row' }, surprise, fix),
    h('ul', { className: 'faults' }, ...items));
}
