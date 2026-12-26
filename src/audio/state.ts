import type { Cams } from '../sim/cam';
import type { Engine } from '../sim/engine';
import type { Side } from '../sim/spec';
import type { SynthState } from './synth';

/** Cycle angle (0..720, crank) at which the lobe takes up the lash on opening and gives it back on closing. */
export function contactAngles(cams: Cams, side: Side, lash: number): [number, number] {
  const h = cams[side].h;
  let i = h.length - 1;
  while (i > 0 && h[i] < lash) i--;
  const half = (i / (h.length - 2)) * 90 * 2;
  const { centre } = cams.valves[side];
  return [centre - half, centre + half];
}

/** Clearance a healthy valve is left with once warm, mm. */
const HEALTHY = { in: 0.125, ex: 0.15 };

export function synthState(e: Engine, volume: number, coversOff: number): SynthState {
  const ticks: SynthState['ticks'] = [];
  const w = e.omega;
  const { spec, cams } = e;
  const { teeth } = spec;
  for (const side of ['in', 'ex'] as Side[]) {
    const healthy = cams.takeUpVelocity(side, HEALTHY[side]);
    for (const { index: c } of e.cyl) {
      for (const k of spec.pair) {
        if (k && !e.allValves) break;
        const lash = e.hotLash(c, side, k);
        if (lash <= 0) continue;
        const v = cams.takeUpVelocity(side, lash);
        const hard = Math.max(0, v / healthy - 1);
        const amp = (0.05 + 0.2 * hard) * Math.min(1.6, w / 260);
        const [open, shut] = contactAngles(cams, side, lash);
        ticks.push({ at: (open + spec.fireAt[c] + 720) % 720, amp: amp * 0.7 });
        ticks.push({ at: (shut + spec.fireAt[c]) % 720, amp });
      }
    }
  }
  const spinning = w > 40;
  const released = e.clutchCapacity < 20;
  return {
    omega: w,
    theta: e.theta,
    ex: e.cyl.map((c) => c.trace.qEx),
    in: e.cyl.map((c) => c.trace.qIn),
    heat: e.cyl.map((c) => Math.min(1, c.egt / 1000) ** 1.5),
    bang: e.cyl.map((c) => (c.fired && w > 5 ? Math.min(1, c.lastPeak / 9e6) * 0.5 : 0)),
    fireAt: spec.fireAt,
    tone: spec.sound,
    ticks,
    slaps: e.chainSlaps(),
    throttle: e.controls.throttle,
    silencer: e.fitted.silencer,
    headers: e.fitted.headers,
    airbox: e.fitted.airbox && e.fitted.filter,
    coversOff,
    // The basket rattles against its hub at idle; pulling the lever loads it and quiets it down.
    clutchRattle: spinning && spec.clutch && e.fitted.clutch ? (released ? 0.1 : 0.32) * Math.max(0, 1 - (w - 130) / 160) : 0,
    clutchSlip: Math.min(1, Math.abs(w / e.ratio - e.shaft) / 60) * Math.min(1, e.clutchCapacity / 60),
    starter: { spin: e.fitted.starter ? e.starterSpin : 0, free: spec.starter.free, ring: teeth.starterDriven, pinion: teeth.starterMotor, reduction: (teeth.starterDriven / teeth.starterPinion) * (teeth.starterWheel / teeth.starterMotor) },
    fan: e.fanOn && e.tune.fan && e.fitted.fan,
    shake: e.shake,
    cold: Math.max(0, Math.min(1, (330 - e.tHead) / 40)),
    volume,
  };
}
