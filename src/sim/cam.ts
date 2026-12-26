import { DEG, type Side, type ValveSpec } from './spec';

const N = 1800; // half-table resolution, cam angle 0..90° from the nose
const STEP = 90 / N;

export interface CamProfile {
  /** Lift in mm above base circle; index = |cam angle from nose| / STEP. */
  h: Float64Array;
  /** dh/dφ in mm/rad, positive towards the nose. */
  dh: Float64Array;
  rampDeg: number;
}

/**
 * Flank acceleration pulse, then long constant-ish deceleration over the nose.
 * Keeps the flat follower contact inside the bucket and the lobe convex.
 */
function build({ lift, halfDur, ramp }: ValveSpec): CamProfile {
  const w = halfDur * DEG;
  const flank = 0.26 * w;
  const steps = 4000;
  const dt = w / steps;
  const accel = (t: number, b: number) =>
    t < flank
      ? Math.sin((Math.PI * t) / flank)
      : -b * Math.sin((Math.PI / 2) * Math.min(1, (t - flank) / (0.22 * w)));
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < steps; i++) {
    const a = accel((i + 0.5) * dt, 1);
    if (a > 0) pos += a;
    else neg -= a;
  }
  const b = pos / neg;
  const v = new Float64Array(steps + 1);
  const s = new Float64Array(steps + 1);
  for (let i = 0; i < steps; i++) {
    v[i + 1] = v[i] + accel((i + 0.5) * dt, b) * dt;
    s[i + 1] = s[i] + 0.5 * (v[i] + v[i + 1]) * dt;
  }
  const k = (lift - 0.1) / s[steps];

  const rampDeg = 24;
  const h = new Float64Array(N + 2);
  const dh = new Float64Array(N + 2);
  for (let i = 0; i <= N + 1; i++) {
    const fromNose = i * STEP;
    const t = (halfDur - fromNose) * DEG;
    let lm = 0;
    let vm = 0;
    if (t > 0) {
      const x = Math.min(steps - 1e-6, t / dt);
      const j = Math.floor(x);
      const f = x - j;
      lm = k * (s[j] + (s[j + 1] - s[j]) * f);
      vm = k * (v[j] + (v[j + 1] - v[j]) * f);
    }
    // Quietening ramp takes up the lash gently before the flank begins.
    const r0 = halfDur - 2;
    const u = Math.min(1, Math.max(0, (r0 + rampDeg - fromNose) / rampDeg));
    const lr = ramp * u * u * (3 - 2 * u);
    const vr = u > 0 && u < 1 ? (ramp * 6 * u * (1 - u)) / (rampDeg * DEG) : 0;
    h[i] = lm + lr;
    dh[i] = vm + vr;
  }
  return { h, dh, rampDeg };
}

/** Cam angle from nose (deg, any range) → |angle| wrapped to 0..180. */
const fold = (camDeg: number): number => {
  let a = camDeg % 360;
  if (a < 0) a += 360;
  return a > 180 ? 360 - a : a;
};

/** Both camshafts of one engine: the lift tables and the questions everyone asks of them. */
export class Cams {
  readonly in: CamProfile;
  readonly ex: CamProfile;

  constructor(readonly valves: Record<Side, ValveSpec>) {
    this.in = build(valves.in);
    this.ex = build(valves.ex);
  }

  lift(side: Side, camDeg: number): number {
    const a = fold(camDeg);
    if (a >= 90) return 0;
    const x = a / STEP;
    const i = x | 0;
    const h = this[side].h;
    return h[i] + (h[i + 1] - h[i]) * (x - i);
  }

  /** Speed (mm per cam radian) at which the lobe closes a given lash. */
  takeUpVelocity(side: Side, lash: number): number {
    const { h, dh } = this[side];
    if (lash <= 0) return 0;
    for (let i = N; i >= 0; i--) if (h[i] >= lash) return dh[i];
    return dh[0];
  }

  /** Cam angle from the nose for a cylinder-local cycle angle (0 = firing TDC). */
  angle(side: Side, cycleDeg: number): number {
    return (cycleDeg - this.valves[side].centre) / 2;
  }

  /** Valve lift in mm after lash. Negative lash holds the valve off its seat. */
  valveLift(side: Side, cycleDeg: number, lash: number): number {
    return Math.max(0, this.lift(side, this.angle(side, cycleDeg)) - lash);
  }
}
