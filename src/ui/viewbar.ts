import type { App } from './app';
import { h, keep, range, segmented } from './dom';

export function viewChips(app: App): HTMLElement {
  return h('nav', { className: 'views', aria: { label: 'Views' } }, ...Object.entries(app.views).map(([id, v]) => {
    const b = h('button', { type: 'button', textContent: v.label, onclick: () => app.show(id) });
    keep(() => b.setAttribute('aria-pressed', String(app.view === id)));
    return b;
  }));
}

const SPEEDS: [number, string][] = [[1, 'Real'], [1 / 10, '1/10'], [1 / 50, '1/50'], [1 / 200, '1/200'], [0, 'Frozen']];

export function watchBar(app: App): HTMLElement {
  const b = app.bench;
  const cell = (label: string, el: HTMLElement) => h('div', { className: 'cell' }, h('span', { textContent: label }), el);
  return h('section', { className: 'watch', aria: { label: 'How you watch it' } },
    cell('Picture speed', segmented('Picture speed', SPEEDS, { get: () => b.slow, set: (v) => (b.slow = v) })),
    cell('Gaps drawn', segmented('Gaps drawn', [[1, 'True size'], [10, '× 10']], { get: () => b.magnify, set: (v) => (b.magnify = v) })),
    range({ label: 'Pull apart', get: () => b.explode, set: (v) => (b.explode = v) }),
    range({ label: 'Shake', min: 0, max: 20, step: 1, get: () => b.shakeScale, set: (v) => (b.shakeScale = v), show: (v) => (v === 0 ? 'off' : `× ${v}`) }),
    range({ label: 'Sound', get: () => app.player.volume, set: (v) => (app.player.volume = v), show: (v) => (v < 0.01 ? 'muted' : `${Math.round(v * 100)}%`) }));
}
