import type { App } from './app';
import { h, svg } from './dom';

const SWEEP = 128;
const at = (deg: number, r: number): [number, number] => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];
const arc = (a: number, b: number, r: number): string => {
  const [x0, y0] = at(a, r);
  const [x1, y1] = at(b, r);
  return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};
const COLD = 40;
const HOT = 125;
const tempX = (c: number) => 74 + 52 * Math.min(1, Math.max(0, (c - COLD) / (HOT - COLD)));

/** Black face, white figures and a temperature strip. Needle is moved every frame, so it bypasses `keep`. */
export function tacho(app: App): { el: HTMLElement; frame: () => void } {
  const { redline, tachoMax, thermo } = app.bench.def.spec;
  const rpmAngle = (rpm: number) => -SWEEP + (2 * SWEEP * Math.min(tachoMax, Math.max(0, rpm))) / tachoMax;
  const face = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': 'Rev counter' });
  face.append(svg('circle', { cx: 100, cy: 100, r: 99, class: 'bezel' }), svg('circle', { cx: 100, cy: 100, r: 93, class: 'face' }));
  face.append(svg('path', { d: arc(rpmAngle(redline), SWEEP, 85), class: 'red' }));
  for (let r = 0; r <= tachoMax; r += 250) {
    const big = r % 1000 === 0;
    if (!big && r % 500) continue;
    const [x0, y0] = at(rpmAngle(r), 90);
    const [x1, y1] = at(rpmAngle(r), big ? 78 : 83);
    face.append(svg('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: big ? 'tick big' : 'tick' }));
    if (big) {
      const [x, y] = at(rpmAngle(r), 66);
      face.append(svg('text', { x, y: y + 5.5, class: 'figure' }, String(r / 1000)));
    }
  }
  face.append(svg('text', { x: 100, y: 66, class: 'small' }, '× 1000 r/min'));
  const digits = svg('text', { x: 100, y: 143, class: 'digits' }, '0');
  face.append(digits);
  face.append(svg('line', { x1: 74, x2: 126, y1: 163, y2: 163, class: 'temp' }), svg('line', { x1: tempX(thermo.lamp), x2: 126, y1: 163, y2: 163, class: 'temp hot' }));
  face.append(svg('text', { x: 67, y: 166.5, class: 'small' }, 'C'), svg('text', { x: 133, y: 166.5, class: 'small' }, 'H'));
  const mark = svg('path', { d: 'M0 -7L4 -14L-4 -14Z', class: 'mark', transform: 'translate(74 170)' });
  const tempText = svg('text', { x: 100, y: 180, class: 'small' }, '');
  const lamp = svg('circle', { cx: 148, cy: 122, r: 4, class: 'lamp' });
  lamp.append(svg('title', {}, 'Coolant temperature'));
  const needle = svg('g', { class: 'needle' }, svg('path', { d: 'M97.6 112L99 24L101 24L102.4 112Z' }), svg('circle', { cx: 100, cy: 100, r: 9 }));
  face.append(mark, tempText, lamp, needle);

  let shown = 0;
  return {
    el: h('div', { className: 'tacho' }, face),
    frame: () => {
      const e = app.bench.engine;
      const rpm = Math.max(0, e.rpm);
      const c = e.tCool - 273;
      // The real clock's needle is damped; the figures would be unreadable if they followed every beat.
      shown += (rpm - shown) * 0.22;
      needle.setAttribute('transform', `rotate(${rpmAngle(shown)} 100 100)`);
      digits.textContent = String(Math.round(shown / 10) * 10);
      mark.setAttribute('transform', `translate(${tempX(c)} 173)`);
      tempText.textContent = `${Math.round(c)} °C`;
      lamp.classList.toggle('on', c > thermo.lamp);
    },
  };
}
