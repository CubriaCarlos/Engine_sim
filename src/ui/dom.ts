type Kid = Node | string | null | false;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & {
  style?: string;
  aria?: Record<string, string>;
};

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  const { style, aria, ...rest } = props;
  Object.assign(e, rest);
  if (style) e.style.cssText = style;
  for (const [k, v] of Object.entries(aria ?? {})) e.setAttribute(k === 'role' ? k : `aria-${k}`, v);
  e.append(...kids.filter((k): k is Node | string => k !== null && k !== false));
  return e;
}

export function svg(tag: string, attrs: Record<string, string | number> = {}, ...kids: (Node | string)[]): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
}

const live: (() => void)[] = [];
/** Keeps a bit of the page in step with the engine. Called about ten times a second. */
export const keep = (f: () => void): void => {
  live.push(f);
  f();
};
export const refresh = (): void => live.forEach((f) => f());

export function text(get: () => string, cls = ''): HTMLSpanElement {
  const e = h('span', { className: cls });
  let last: string | null = null;
  keep(() => {
    const s = get();
    if (s !== last) e.textContent = last = s;
  });
  return e;
}

export interface Bound<T> { get: () => T; set: (v: T) => void }

export function segmented<T extends string | number>(label: string, options: [T, string][], { get, set }: Bound<T>): HTMLElement {
  const buttons = options.map(([v, name]) => h('button', { type: 'button', textContent: name, onclick: () => (set(v), refresh()) }));
  keep(() => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === get()))));
  return h('div', { className: 'seg', aria: { role: 'group', label } }, ...buttons);
}

export interface RangeSpec extends Bound<number> {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  show?: (v: number) => string;
  keyHint?: string;
  cls?: string;
}

export function range({ label, min = 0, max = 1, step = 0.01, get, set, show, keyHint, cls = '' }: RangeSpec): HTMLElement {
  const input = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), aria: { label } });
  input.oninput = () => (set(input.valueAsNumber), refresh());
  keep(() => {
    const v = get();
    if (Math.abs(input.valueAsNumber - v) > step / 2) input.value = String(v);
    input.style.setProperty('--fill', `${((v - min) / (max - min)) * 100}%`);
    if (show) input.setAttribute('aria-valuetext', show(v));
  });
  return h('label', { className: `range ${cls}` },
    h('span', { className: 'range-top' }, h('span', { textContent: label }), keyHint ? h('kbd', { textContent: keyHint }) : null, show ? text(() => show(get()), 'num') : null),
    input);
}

/** On for as long as the button is held, by mouse, finger or key. */
export function whileHeld(b: HTMLElement, set: (on: boolean) => void): void {
  let on = false;
  const to = (now: boolean) => now !== on && set((on = now));
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    to(true);
  });
  for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, () => to(false));
  const press = (now: boolean) => (e: KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    to(now);
  };
  b.addEventListener('keydown', press(true));
  b.addEventListener('keyup', press(false));
}

/** Fires at once, then repeats while held down. */
export function onHold(b: HTMLElement, f: () => void): void {
  let t = 0;
  const stop = () => clearTimeout(t);
  b.addEventListener('pointerdown', () => {
    const again = () => {
      f();
      t = window.setTimeout(again, 70);
    };
    f();
    t = window.setTimeout(again, 380);
  });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, stop);
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    f();
  });
}
