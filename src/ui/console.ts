import { Rider } from '../sim/rider';
import type { Load } from '../sim/tune';
import type { App } from './app';
import { h, keep, range, refresh, segmented, text, whileHeld } from './dom';
import { tacho } from './tacho';

const approach = (x: number, to: number, by: number) => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));

/** What the feet can do, from the keys, the picture or a part's card. */
export interface Feet {
  /** One push of the gear pedal: 1 lifts it, −1 presses it down. */
  shift: (dir: 1 | -1) => void;
  brake: (on: boolean) => void;
}

/** Handlebar controls: left hand on the left, right hand on the right, clock in the middle. */
export function consolePanel(app: App): Feet & { el: HTMLElement; frame: (dt: number) => void } {
  const e = () => app.bench.engine;
  const { cvt, jets, gears } = app.bench.def.spec;
  const rider = new Rider(app.bench.engine, (why) => app.tell(why));
  const held = new Set<string>();
  /** Where the levers sit when no key is holding them. */
  const rest = { throttle: 0, clutch: 0, stop: 0 };

  const starter = h('button', { type: 'button', className: 'starter', textContent: 'Start', aria: { label: 'Starter, hold it down' } });
  const press = (on: boolean) => {
    void app.player.start();
    e().controls.starter = on;
    if (on) {
      held.add('starter');
      app.tell('');
    } else held.delete('starter');
    if (on && !e().fitted.starter) app.tell('Nothing happens: the starter is not all there.');
    if (on && e().interlocked) app.tell('It will not crank in gear. Hold the clutch in with C, or find neutral with N.');
    if (on && app.bench.missingVital) app.tell(`It cannot turn over without this part: ${app.bench.missingVital.toLowerCase()}.`);
    refresh();
  };
  whileHeld(starter, press);
  keep(() => starter.classList.toggle('on', e().controls.starter));

  const kill = h('button', { type: 'button', className: 'kill', onclick: () => toggleKill() });
  const toggleKill = () => {
    e().controls.ignition = !e().controls.ignition;
    refresh();
  };
  keep(() => {
    kill.setAttribute('aria-pressed', String(e().controls.ignition));
    kill.textContent = e().controls.ignition ? 'Run' : 'Off';
  });

  const pedal = (move: () => void) => {
    if (e().controls.load === 'dyno') rider.moveTo('free');
    move();
    refresh();
  };
  const shift = (dir: 1 | -1) => pedal(() => rider.shift(dir));
  const stopping = (on: boolean) => {
    if (on && !e().fitted.rearBrake && e().controls.load !== 'road') app.tell('Nothing happens: the back brake is not all there.');
    if (on) held.add('stop');
    else held.delete('stop');
  };
  const keys: Record<string, { down: () => void; up?: () => void }> = {
    KeyS: { down: () => press(true), up: () => press(false) },
    KeyK: { down: toggleKill },
    KeyW: { down: () => held.add('throttle'), up: () => held.delete('throttle') },
    ArrowUp: { down: () => held.add('throttle'), up: () => held.delete('throttle') },
    ArrowDown: { down: () => stopping(true), up: () => stopping(false) },
    ...(cvt ? {} : { KeyC: { down: () => held.add('clutch'), up: () => held.delete('clutch') } }),
    ...(gears ? {
      KeyE: { down: () => shift(1) },
      KeyQ: { down: () => shift(-1) },
      KeyN: { down: () => pedal(() => (rider.goal = 0)) },
    } : {}),
    ArrowRight: { down: () => held.add('fwd'), up: () => held.delete('fwd') },
    ArrowLeft: { down: () => held.add('back'), up: () => held.delete('back') },
  };
  const typing = (t: EventTarget | null) => t instanceof HTMLInputElement;
  addEventListener('keydown', (ev) => {
    const k = keys[ev.code];
    if (!k || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || (typing(ev.target) && ev.code.startsWith('Arrow'))) return;
    ev.preventDefault();
    k.down();
  });
  addEventListener('keyup', (ev) => keys[ev.code]?.up?.());
  addEventListener('blur', () => {
    held.clear();
    e().controls.starter = false;
  });

  const clock = tacho(app);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const loads: [Load, string][] = [['free', 'On its stand'], ['road', 'On the road'], ['dyno', 'Dyno']];
  const ride = (load: Load) => {
    rider.moveTo(load);
    if (load === 'road' && gears) app.tell('One down, five up: Q for first, E for the rest. Then open the throttle. The down arrow brakes.');
  };
  const brake = range({ label: 'Dyno brake', get: () => e().controls.brake, set: (v) => (e().controls.brake = v), min: 0.1, max: 3, step: 0.05, show: (v) => pct(v / 3) });
  const speed = h('p', { className: 'quiet' }, text(() => `${Math.round(Math.abs(e().roadSpeed) * 3.6)}`, 'num big'), text(() => (e().controls.load === 'road' ? ' km/h' : ' km/h, wheel in the air')));
  const box = gears && h('div', { className: 'gears' }, h('kbd', { textContent: 'Q' }),
    segmented('Gear', [1, 0, ...gears.slice(1).map((_, i) => i + 2)].map((g) => [g, g ? `${g}` : 'N']), { get: () => e().controls.gear, set: (g) => (rider.goal = g) }),
    h('kbd', { textContent: 'E' }));
  const warmth = h('div', { className: 'row' },
    h('button', { type: 'button', className: 'plain', textContent: 'Warm it up', onclick: () => (e().preheat(), refresh()) }),
    h('button', { type: 'button', className: 'plain', textContent: 'Let it go cold', onclick: () => {
      if (e().omega !== 0) return app.tell('Stop it first: switch the kill switch to off.');
      e().coolDown();
      refresh();
    } }));

  const idle = range({ label: 'Idle speed screw', get: () => e().tune.idleScrew, set: (v) => (e().tune.idleScrew = v), max: 7, step: 0.25, show: (v) => `${v.toFixed(2)} turns` });
  const levers = [
    ...(cvt ? [] : [range({ label: 'Clutch lever', keyHint: 'C', get: () => e().controls.clutch, set: (v) => (rest.clutch = e().controls.clutch = v), show: (v) => (v < 0.01 ? 'released' : v > 0.99 ? 'pulled in' : pct(v)) })]),
    ...(jets ? [range({ label: 'Choke', get: () => e().controls.choke, set: (v) => (e().controls.choke = v), step: 0.05, show: (v) => (v < 0.01 ? 'off' : pct(v)) })] : []),
  ];

  /** With nothing for the left hand to do, the idle screw moves over to it. */
  const lonely = !levers.length;
  const brakes = range({ label: 'Brakes', keyHint: '↓', get: () => e().controls.stop, set: (v) => (rest.stop = e().controls.stop = v), show: pct });
  keep(() => {
    const l = e().controls.load;
    brake.hidden = l !== 'dyno';
    speed.hidden = l === 'dyno';
    if (box) box.hidden = l === 'dyno';
    warmth.hidden = l === 'road';
    idle.hidden = l === 'road' && !lonely;
    brakes.hidden = l === 'dyno';
  });

  const el = h('section', { className: 'console', aria: { label: 'Rider controls' } },
    h('div', { className: 'hand' }, ...(lonely ? [idle] : levers)),
    h('div', { className: 'load' }, segmented('What the engine drives', loads, { get: () => e().controls.load, set: ride }), brake, speed, box ?? null, warmth),
    clock.el,
    h('div', { className: 'switches' },
      h('div', { className: 'switch' }, h('span', {}, 'Kill switch ', h('kbd', { textContent: 'K' })), kill),
      h('div', { className: 'switch' }, h('span', {}, 'Starter ', h('kbd', { textContent: 'S' })), starter)),
    h('div', { className: 'hand' },
      range({ label: 'Throttle', keyHint: 'W', cls: 'throttle', step: 0.005, get: () => e().controls.throttle, set: (v) => (rest.throttle = e().controls.throttle = v), show: pct }),
      lonely ? null : idle, brakes));

  return {
    el,
    shift,
    brake: stopping,
    frame: (dt) => {
      const c = e().controls;
      rider.step(dt, { throttle: held.has('throttle') ? 1 : rest.throttle, clutch: held.has('clutch') ? 1 : rest.clutch });
      c.stop = approach(c.stop, held.has('stop') ? 1 : rest.stop, dt * 5);
      const turn = Number(held.has('fwd')) - Number(held.has('back'));
      if (turn) app.bench.bar(turn * dt * 90);
      clock.frame();
    },
  };
}
