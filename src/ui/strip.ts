import { ENGINES } from '../engines';
import { SYSTEMS, type Look, type Part, type System } from '../scene/assembly';
import type { App } from './app';
import type { Feet } from './console';
import { h, keep, refresh, svg, whileHeld } from './dom';

const LOOKS: [Look, string][] = [['solid', 'Fitted'], ['ghost', 'See-through'], ['off', 'Taken off']];

/** What a pedal's card offers besides taking it off. */
const WORK: Record<NonNullable<Part['spec']['works']>, (feet: Feet) => HTMLElement[]> = {
  shift: (feet) => [
    h('button', { type: 'button', className: 'plain', textContent: 'Press it down', onclick: () => feet.shift(-1) }),
    h('button', { type: 'button', className: 'plain', textContent: 'Lift it up', onclick: () => feet.shift(1) }),
  ],
  brake: (feet) => {
    const b = h('button', { type: 'button', className: 'plain', textContent: 'Hold to brake' });
    whileHeld(b, feet.brake);
    return [b];
  },
};

function icon(look: Look): SVGElement {
  const s = svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  if (look === 'solid') s.append(svg('circle', { cx: 8, cy: 8, r: 5, fill: 'currentColor' }));
  if (look === 'ghost') s.append(svg('circle', { cx: 8, cy: 8, r: 4.6, fill: 'currentColor', 'fill-opacity': 0.18, stroke: 'currentColor', 'stroke-width': 1.3 }));
  if (look === 'off') s.append(svg('path', { d: 'M4.4 4.4l7.2 7.2M11.6 4.4l-7.2 7.2', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round' }));
  return s;
}

/** Changes a part and says what had to come off to get at it. */
export function change(app: App, id: string, look: Look): void {
  const a = app.bench.model;
  const cleared = a.setLook(id, look);
  app.view = null;
  if (cleared.length) {
    const names = cleared.map((x) => a.get(x).spec.name.toLowerCase());
    const list = names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
    app.tell(`${look === 'off' ? 'Came off first' : 'Had to come off to fit it'}: ${list}.`);
  }
  refresh();
}

function looks(label: string, get: () => Look | null, set: (l: Look) => void): HTMLElement {
  const buttons = LOOKS.map(([look, name]) => h('button', { type: 'button', title: name, aria: { label: `${label}: ${name.toLowerCase()}` }, onclick: () => set(look) }, icon(look)));
  keep(() => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(LOOKS[i][0] === get()))));
  return h('div', { className: 'looks', aria: { role: 'group', label } }, ...buttons);
}

/** Swapping engines reloads the page: everything on it is built for one engine. */
function picker(app: App): HTMLElement {
  const all = Object.entries(ENGINES);
  return h('nav', { className: 'seg engines', aria: { label: 'Engine on the bench' } }, ...all.map(([id, e]) =>
    h('button', { type: 'button', textContent: e.label, aria: { pressed: String(e === app.bench.def) }, onclick: () => {
      if (e !== app.bench.def) location.search = `?engine=${id}`;
    } })));
}

export function stripPanel(app: App, feet: Feet): HTMLElement {
  const a = app.bench.model;
  const all = [...a.parts.values()];
  const row = (p: Part) => {
    const id = p.spec.id;
    const name = h('button', { type: 'button', className: 'part-name', textContent: p.spec.name, onclick: () => app.select(app.selected === id ? null : id) });
    const li = h('li', { onpointerenter: () => app.point(id), onpointerleave: () => app.point(null) }, name, looks(p.spec.name, () => p.look, (l) => change(app, id, l)));
    let was = false;
    keep(() => {
      const on = app.selected === id;
      li.classList.toggle('is-off', p.look === 'off');
      li.classList.toggle('is-picked', on);
      if (on && !was) {
        li.closest('details')!.open = true;
        li.scrollIntoView({ block: 'nearest' });
      }
      was = on;
    });
    return li;
  };
  const systems = (Object.keys(SYSTEMS) as System[]).filter((key) => all.some((p) => p.spec.system === key)).map((key) => {
    const title = app.bench.def.systems?.[key] ?? SYSTEMS[key];
    const parts = all.filter((p) => p.spec.system === key);
    const common = () => (parts.every((p) => p.look === parts[0].look) ? parts[0].look : null);
    const setAll = (l: Look) => {
      // Outermost first, so nothing gets reported as being in the way.
      for (const p of [...parts].sort((x, y) => a.blockers(x.spec.id).length - a.blockers(y.spec.id).length)) a.setLook(p.spec.id, l);
      app.view = null;
      refresh();
    };
    return h('details', {}, h('summary', {}, h('span', { textContent: title }), looks(title, common, setAll)), h('ul', {}, ...parts.map(row)));
  });
  for (const d of systems) d.querySelector('.looks')!.addEventListener('click', (e) => e.preventDefault());

  const card = h('div', { className: 'card' });
  let buttons: () => void = () => {};
  let shown: string | null | undefined;
  keep(() => {
    if (shown === app.selected) return;
    shown = app.selected;
    if (!shown) {
      card.replaceChildren(h('p', { className: 'quiet', textContent: 'Click any part on the engine to see what it does. Double-click to take it off.' }));
      return;
    }
    const p = a.get(shown);
    const action = h('button', { type: 'button', className: 'plain', onclick: () => change(app, p.spec.id, p.look === 'off' ? 'solid' : 'off') });
    const glass = h('button', { type: 'button', className: 'plain', onclick: () => change(app, p.spec.id, p.look === 'ghost' ? 'solid' : 'ghost') });
    const work = p.spec.works ? h('div', { className: 'row' }, ...WORK[p.spec.works](feet)) : null;
    buttons = () => {
      if (work) work.hidden = p.look === 'off';
      action.textContent = p.look === 'off' ? 'Put it back' : 'Take it off';
      glass.textContent = p.look === 'ghost' ? 'Make it solid' : 'See through it';
    };
    buttons();
    card.replaceChildren(
      h('h3', { textContent: p.spec.name }),
      h('p', { textContent: p.spec.note }),
      ...(p.spec.data ? [h('dl', {}, ...p.spec.data.flatMap(([k, v]) => [h('dt', { textContent: k }), h('dd', { textContent: v })]))] : []),
      ...(work ? [work] : []),
      h('div', { className: 'row' }, action, glass),
    );
  });
  keep(() => buttons());

  const count = h('p', { className: 'quiet' });
  keep(() => {
    const off = all.filter((p) => p.look === 'off').length;
    count.textContent = off ? `${off} of ${all.length} parts on the bench` : 'Everything is bolted on';
  });
  const refit = h('button', { type: 'button', className: 'plain', textContent: 'Put everything back', onclick: () => app.show('whole') });
  return h('aside', { className: 'panel left', aria: { label: 'Parts' } }, h('header', {}, h('h1', { textContent: app.bench.def.spec.name }), picker(app), count), h('div', { className: 'scroll' }, ...systems), card, h('footer', {}, refit));
}
