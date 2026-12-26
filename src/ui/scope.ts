import { BINS, BIN_DEG } from '../sim/engine';
import type { App } from './app';
import { h, keep, segmented, svg, text } from './dom';

const W = 312;
const H = 148;
const PAD = { l: 30, r: 8, t: 8, b: 20 };
const X = (deg: number) => PAD.l + (deg / 720) * (W - PAD.l - PAD.r);

interface Series { label: string; color: string; at: (bin: number) => number }

function chart(app: App, o: { title: string; unit: string; ticks: (top: number) => number[]; top: (peak: number) => number; series: () => Series[]; digits: number }): HTMLElement {
  const Y = (v: number, top: number) => PAD.t + (1 - Math.max(0, v) / top) * (H - PAD.t - PAD.b);
  const grid = svg('g', { class: 'grid' });
  const lines = svg('g', { class: 'lines' });
  const cursor = svg('line', { class: 'cursor', y1: PAD.t, y2: H - PAD.b });
  const hair = svg('line', { class: 'hair', y1: PAD.t, y2: H - PAD.b, visibility: 'hidden' });
  const pic = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${o.title}, ${o.unit}, against crank angle` }, grid, lines, cursor, hair);
  for (const d of [0, 180, 360, 540, 720]) {
    const t = svg('text', { x: X(d), y: H - 6, 'text-anchor': d === 0 ? 'start' : d === 720 ? 'end' : 'middle' }, `${d}°`);
    pic.append(t);
  }
  const tip = h('div', { className: 'tip', hidden: true });
  const legend = h('div', { className: 'legend' });
  let top = 0;
  let hover: number | null = null;
  const draw = () => {
    if (!pic.isConnected || pic.closest('[hidden]')) return;
    const all = o.series();
    let peak = 0;
    for (const s of all) for (let i = 0; i < BINS; i++) peak = Math.max(peak, s.at(i));
    const next = o.top(peak);
    if (next !== top) {
      top = next;
      grid.replaceChildren(...o.ticks(top).flatMap((v) => [
        svg('line', { x1: PAD.l, x2: W - PAD.r, y1: Y(v, top), y2: Y(v, top) }),
        svg('text', { x: PAD.l - 5, y: Y(v, top) + 3.5, 'text-anchor': 'end' }, String(v)),
      ]));
    }
    lines.replaceChildren(...all.map((s) => {
      let d = '';
      for (let i = 0; i < BINS; i++) d += `${i ? 'L' : 'M'}${X(i * BIN_DEG).toFixed(1)} ${Y(s.at(i), top).toFixed(1)}`;
      return svg('path', { d, stroke: s.color });
    }));
    const key = all.map((s) => s.label).join();
    if (legend.dataset.key !== key) {
      legend.dataset.key = key;
      legend.replaceChildren(...all.map((s) => h('span', {}, h('i', { style: `background:${s.color}` }), s.label)));
    }
    const x = X(app.bench.theta);
    cursor.setAttribute('x1', String(x));
    cursor.setAttribute('x2', String(x));
    if (hover !== null) {
      const bin = hover;
      hair.setAttribute('x1', String(X(bin * BIN_DEG)));
      hair.setAttribute('x2', String(X(bin * BIN_DEG)));
      tip.replaceChildren(h('b', { textContent: `${Math.round(bin * BIN_DEG)}°` }), ...all.map((s) => h('span', {}, h('i', { style: `background:${s.color}` }), `${s.label} ${s.at(bin).toFixed(o.digits)} ${o.unit}`)));
      tip.style.left = `${Math.min(62, (X(bin * BIN_DEG) / W) * 100)}%`;
    }
  };
  pic.addEventListener('pointermove', (e) => {
    const r = pic.getBoundingClientRect();
    const deg = (((e.clientX - r.left) / r.width) * W - PAD.l) / (W - PAD.l - PAD.r) * 720;
    hover = Math.min(BINS - 1, Math.max(0, Math.round(deg / BIN_DEG)));
    tip.hidden = false;
    hair.setAttribute('visibility', 'visible');
    draw();
  });
  pic.addEventListener('pointerleave', () => {
    hover = null;
    tip.hidden = true;
    hair.setAttribute('visibility', 'hidden');
  });
  keep(draw);
  return h('figure', {}, h('figcaption', {}, h('strong', { textContent: o.title }), h('span', { textContent: o.unit })), legend, h('div', { className: 'plot' }, pic, tip));
}

const plugWord = (c: number) => (c < 0.2 ? 'sooty black' : c < 0.38 ? 'dark brown' : c < 0.64 ? 'light tan' : c < 0.82 ? 'pale' : 'chalk white');
/** Cylinders keep the same colour in every chart and table. */
const CYL_COLOR = ['var(--c1)', 'var(--c2)', 'var(--c8)', 'var(--c9)'];
const CIRCUITS = [['pilot', 'Pilot', '--c3'], ['needle', 'Needle', '--c4'], ['main', 'Main jet', '--c5'], ['choke', 'Choke', '--c6']] as const;

export function scopeTab(app: App): HTMLElement {
  const e = () => app.bench.engine;
  const { fireAt, cylinders, injection, cvt, vtec, valves, pair } = app.bench.def.spec;
  const each = fireAt.map((_, c) => c);
  let cyl = 0;
  const spinning = () => e().omega > 5;
  const per = (label: string, f: (c: number) => string) => h('tr', {}, h('th', { textContent: label, scope: 'row' }), ...each.map((c) => h('td', {}, text(() => f(c), 'num'))));
  const cylTable = h('table', {},
    h('thead', {}, h('tr', {}, h('td'), ...each.map((c) => h('th', { scope: 'col', aria: { label: `Cylinder ${c + 1}` } }, h('i', { className: 'dot', style: `background:${CYL_COLOR[c]}` }), cylinders > 2 ? `${c + 1}` : `Cylinder ${c + 1}`)))),
    h('tbody', {},
      per('Air to fuel', (c) => { const a = e().cyl[c].afr; return !spinning() || a <= 0 ? '–' : a > 40 ? 'no fuel' : `${a.toFixed(1)} : 1`; }),
      per('Peak pressure', (c) => (spinning() ? `${(e().cyl[c].lastPeak / 1e5).toFixed(0)} bar` : '–')),
      per('Exhaust gas', (c) => `${Math.round(e().cyl[c].egt - 273)} °C`),
      per('Cylinder filling', (c) => (spinning() ? `${Math.round(e().cyl[c].ve * 100)}%` : '–')),
      ...(injection ? [per('Injector open', (c) => (spinning() ? `${e().cyl[c].pulse.toFixed(1)} ms` : '–'))] : []),
      per('Misfires', (c) => (spinning() ? `${Math.round(e().cyl[c].misfire * 100)}%` : '–')),
      per('Plug colour', (c) => plugWord(e().cyl[c].plugColour))));
  const whole = (label: string, f: () => string) => [h('dt', { textContent: label }), h('dd', {}, text(f, 'num'))];
  // Damped like the needle of a gauge: with few cylinders the raw figure jumps from beat to beat.
  let torque = 0;
  let power = 0;
  keep(() => {
    torque += (Math.max(0, e().torque) - torque) * 0.3;
    power += (Math.max(0, e().power) - power) * 0.3;
  });
  const totals = h('dl', { className: 'totals' },
    ...whole('Torque', () => `${torque.toFixed(1)} Nm`),
    ...whole('Power', () => `${(power / 1000).toFixed(1)} kW`),
    ...whole('Coolant', () => `${Math.round(e().tCool - 273)} °C`),
    ...whole('Oil', () => `${Math.round(e().tOil - 273)} °C`),
    ...whole('Output shaft', () => `${Math.round((Math.max(0, e().shaft) * 60) / (2 * Math.PI))} rpm`),
    ...whole(cvt ? 'Clutch' : 'Clutch plates', () => `${Math.round(e().clutchTemp - 273)} °C`),
    ...(cvt ? whole('Belt ratio', () => `${e().ratio.toFixed(2)} : 1`) : whole('Clutch opening', () => `${e().clutchLift.toFixed(2)} mm`)),
    ...(vtec ? whole('Valves at work', () => `${(e().allValves ? 2 : 1) * cylinders * pair.length} of ${2 * cylinders * pair.length}`) : []),
    ...whole('Vibration', () => `${e().shake.toFixed(0)} mm/s`));

  const bars = each.map((c) => {
    const parts = CIRCUITS.map(([key, name, color]) => {
      const s = h('span', { style: `background:var(${color})`, title: name });
      keep(() => {
        const share = e().cyl[c].split[key];
        s.hidden = share < 0.005;
        s.style.flexGrow = String(share);
      });
      return s;
    });
    return h('div', { className: 'mixbar' }, h('b', { textContent: String(c + 1) }), h('div', {}, ...parts));
  });
  const legend = h('div', { className: 'legend' }, ...CIRCUITS.map(([key, name, color]) =>
    h('span', {}, h('i', { style: `background:var(${color})` }), name, ' ', text(() => `${Math.round(e().cyl[0].split[key] * 100)}%`, 'num'))));

  const lifts = Math.max(valves.in.lift, valves.ex.lift) > 9 ? 12 : 9;
  const bar = (bin: number, c: number) => e().cyl[c].trace.p[bin] / 1e5;
  return h('div', { className: 'tab-body' },
    chart(app, {
      title: 'Cylinder pressure', unit: 'bar', digits: 1,
      top: (p) => [5, 20, 40, 60, 80, 100].find((t) => t >= p * 1.03) ?? 120,
      ticks: (t) => [0, t / 2, t],
      series: () => each.map((c) => ({ label: `Cylinder ${c + 1}`, color: CYL_COLOR[c], at: (i) => bar(i, c) })),
    }),
    cylinders === 1 ? null : h('div', { className: 'row between' }, h('span', { className: 'quiet', textContent: 'Valves of' }), segmented('Cylinder', each.map((c): [number, string] => [c, cylinders > 2 ? `${c + 1}` : `Cylinder ${c + 1}`]), { get: () => cyl, set: (v) => (cyl = v) })),
    chart(app, {
      title: 'Valve lift', unit: 'mm', digits: 2,
      top: () => lifts, ticks: () => [0, lifts / 3, (2 * lifts) / 3, lifts],
      series: () => (['in', 'ex'] as const).map((side) => ({
        label: side === 'in' ? 'Intake' : 'Exhaust', color: side === 'in' ? 'var(--c3)' : 'var(--c7)',
        at: (i) => e().cams.valveLift(side, (i * BIN_DEG - fireAt[cyl] + 720) % 720, e().hotLash(cyl, side, 0)),
      })),
    }),
    injection ? null : h('figure', {}, h('figcaption', {}, h('strong', { textContent: 'Where the petrol comes from' }), h('span', { textContent: 'share, per cylinder' })), legend, ...bars),
    cylTable, totals);
}
