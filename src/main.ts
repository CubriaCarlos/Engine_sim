import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './ui/style.css';
import * as T from 'three';
import { Player } from './audio/player';
import { synthState } from './audio/state';
import { Bench } from './bench';
import { ENGINES } from './engines';
import type { EngineId } from './engines/specs';
import type { Part } from './scene/assembly';
import { Stage } from './scene/stage';
import { adjustTab } from './ui/adjust';
import type { App } from './ui/app';
import { consolePanel } from './ui/console';
import { h, refresh } from './ui/dom';
import { scopeTab } from './ui/scope';
import { change, stripPanel } from './ui/strip';
import { symptomsTab } from './ui/symptoms';
import { viewChips, watchBar } from './ui/viewbar';
import { viewsOf } from './ui/views';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const stage = new Stage(canvas);
const def = ENGINES[new URLSearchParams(location.search).get('engine') as EngineId] ?? ENGINES.cb500;
const bench = new Bench(stage, def);
const views = viewsOf(def);
const player = new Player();
bench.engine.preheat();
document.title = `${def.label} engine on the bench`;

const toast = h('p', { className: 'toast', hidden: true, aria: { role: 'status' } });
let toastTimer = 0;
let lit: string | null = null;

const app: App = {
  bench, stage, player, views,
  selected: null,
  view: 'whole',
  select(id) {
    app.selected = id;
    refresh();
  },
  point(id) {
    if (id === lit) return;
    for (const p of lit ? bench.model.named(lit) : []) p.hover = false;
    for (const p of id ? bench.model.named(id) : []) p.hover = true;
    lit = id;
  },
  show(id) {
    const v = views[id];
    app.view = id;
    bench.model.setAll(v.look);
    if (v.magnify) bench.magnify = v.magnify;
    stage.look(v.from, v.at);
    label.hidden = true;
    app.point(null);
    refresh();
  },
  tell(message) {
    toast.textContent = message;
    toast.hidden = !message;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.hidden = true), 2600 + message.length * 45);
  },
};

// --- Page ---------------------------------------------------------------------
const TABS: [string, HTMLElement][] = [['Adjust', adjustTab(app)], ['Measure', scopeTab(app)], ['Symptoms', symptomsTab(app)]];
const openTab = (i: number) => {
  TABS.forEach(([, body], k) => (body.hidden = k !== i));
  tabButtons.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
  refresh();
};
const tabButtons = TABS.map(([name], i) => h('button', { type: 'button', textContent: name, aria: { role: 'tab' }, onclick: () => openTab(i) }));
const right = h('aside', { className: 'panel right', aria: { label: 'Tuning and measuring' } }, h('div', { className: 'tabs', aria: { role: 'tablist' } }, ...tabButtons), h('div', { className: 'scroll' }, ...TABS.map(([, b]) => b)));
const rider = consolePanel(app);
const left = stripPanel(app, rider);
const watch = watchBar(app);
const label = h('div', { className: 'label', hidden: true });
const drawers = h('div', { className: 'drawers' },
  ...([['Parts', left], ['Tools', right]] as const).map(([name, el]) => h('button', { type: 'button', textContent: name, onclick: () => {
    const open = !el.classList.contains('open');
    for (const p of [left, right]) p.classList.remove('open');
    el.classList.toggle('open', open);
  } })));
ui.append(left, right, viewChips(app), watch, rider.el, toast, label, drawers);
openTab(0);

const fit = () => {
  const docked = matchMedia('(min-width: 1000px)').matches;
  stage.resize({
    left: docked ? left.offsetWidth : 0,
    right: docked ? right.offsetWidth : 0,
    top: 40,
    bottom: rider.el.offsetHeight + watch.offsetHeight,
  });
};
new ResizeObserver(fit).observe(canvas);
fit();
stage.look(views.whole.from, views.whole.at, false);

// --- Picking ------------------------------------------------------------------
const ray = new T.Raycaster();
const pointer = { x: 0, y: 0, moved: false, down: null as [number, number] | null };
const pick = (): Part | null => {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(((pointer.x - r.left) / r.width) * 2 - 1, 1 - ((pointer.y - r.top) / r.height) * 2), stage.camera);
  const meshes = [...bench.model.parts.values()].flatMap((p) => (p.look === 'off' ? [] : p.meshes));
  let glass: Part | null = null;
  for (const hit of ray.intersectObjects(meshes, false)) {
    let o: T.Object3D | null = hit.object;
    while (o && !o.userData.part) o = o.parent;
    const part = o!.userData.part as Part;
    if (part.look === 'solid') return part;
    glass ??= part;
  }
  return glass;
};
/** What the mouse does to a pedal, said on its label. */
const HINT = { shift: 'drag it up or down to change gear', brake: 'hold it to brake' };
/** The gear pedal in the mouse's grip, by the height it was taken at. It has to be let go of before the next change. */
let grip: number | null = null;
// Ahead of the camera's own listener, which would start turning the picture.
canvas.addEventListener('pointerdown', (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY });
  const works = e.button === 0 && pick()?.spec.works;
  if (!works) return;
  stage.controls.enabled = false;
  if (works === 'brake') rider.brake(true);
  else grip = e.clientY;
  const release = () => {
    stage.controls.enabled = true;
    grip = null;
    if (works === 'brake') rider.brake(false);
    for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, release);
  };
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, release);
}, { capture: true });
canvas.addEventListener('pointermove', (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, moved: e.buttons === 0 });
  if (grip === null || Math.abs(e.clientY - grip) < 8) return;
  rider.shift(e.clientY < grip ? 1 : -1);
  grip = null;
});
canvas.addEventListener('pointerleave', () => {
  pointer.moved = false;
  label.hidden = true;
  app.point(null);
});
canvas.addEventListener('pointerdown', (e) => {
  pointer.down = [e.clientX, e.clientY];
  label.hidden = true;
});
canvas.addEventListener('click', (e) => {
  if (!pointer.down || Math.hypot(e.clientX - pointer.down[0], e.clientY - pointer.down[1]) > 5) return;
  Object.assign(pointer, { x: e.clientX, y: e.clientY });
  app.select(pick()?.spec.id ?? null);
});
canvas.addEventListener('dblclick', () => {
  const p = pick();
  if (p) change(app, p.spec.id, 'off');
});
const hover = () => {
  if (!pointer.moved) return;
  pointer.moved = false;
  const p = pick();
  app.point(p?.spec.id ?? null);
  label.hidden = !p;
  canvas.style.cursor = p?.spec.works === 'shift' ? 'ns-resize' : p?.spec.works ? 'pointer' : '';
  if (p) {
    label.textContent = p.spec.name + (p.spec.works ? `: ${HINT[p.spec.works]}` : '');
    label.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 16}px)`;
  }
};

// --- Loop ---------------------------------------------------------------------
const drain = () => {
  for (const ev of bench.engine.events) {
    if (ev.type === 'stall') app.tell(bench.missingVital ? `Stopped: ${bench.missingVital.toLowerCase()} is off.` : bench.engine.controls.ignition ? `It stalled.${bench.engine.gear && !def.spec.cvt ? ' Hold C as you come to a stop, or go to neutral with N.' : ''}` : 'Engine off.');
    else if (ev.type !== 'fire') player.hit({ type: ev.type, cyl: ev.cyl, strength: ev.strength });
  }
  bench.engine.events.length = 0;
};
let last = performance.now();
let slowTick = 0;
const frame = (now: number) => {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 25, Math.max(0, (now - last) / 1000));
  last = now;
  rider.frame(dt);
  bench.step(dt);
  drain();
  if (player.live) player.update(synthState(bench.engine, player.volume, bench.coversOff));
  hover();
  if (now - slowTick > 110) {
    slowTick = now;
    refresh();
  }
  stage.render(dt);
};
requestAnimationFrame(frame);
app.tell('Hold Start, or the S key, until it catches.');
addEventListener('pointerdown', () => void player.start(), { once: true });
document.addEventListener('visibilitychange', () => (document.hidden ? player.pause() : player.resume()));
Object.assign(window, { bench, app });
