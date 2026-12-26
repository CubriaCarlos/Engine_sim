import type { Engine } from './engine';
import { TAU } from './spec';
import type { Load } from './tune';

/** Where the hands should end up, from keys and sliders. */
export interface Hands { throttle: number; clutch: number }

const approach = (x: number, to: number, by: number) => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));

/**
 * Moves the throttle and the clutch lever, and works the gear pedal. A change borrows both hands for as long as it takes:
 * lever in, throttle shut or blipped, lever out. With the lever already held in, the foot does the rest alone.
 */
export class Rider {
  /** The gear asked for. Changes go one at a time until they get there, bar those to and from neutral. */
  goal = 0;
  private doing: 'ride' | 'pull' | 'match' | 'release' | 'launch' = 'ride';
  private next = 0;
  private since = 0;
  /** Which way the pedal was last pushed. */
  private push = 0;
  /** As at the pedal: first is below neutral, the rest above. */
  private readonly order: number[];

  constructor(private readonly e: Engine, private readonly refuse: (why: string) => void = () => {}) {
    const [first, ...rest] = (e.spec.gears ?? []).map((_, i) => i + 1);
    this.order = first ? [first, 0, ...rest] : [];
  }

  /** One push of the pedal. Out of neutral on the move, up means the first gear that suits the speed. */
  shift(dir: 1 | -1): void {
    const fits = this.order.find((g) => g > 1 && this.rpmIn(g) < 0.85 * this.e.spec.redline);
    this.goal = (!this.goal && dir > 0 && fits) || (this.beyond(this.goal, dir) ?? this.goal);
  }

  /** Puts the bike down on the road, up on its stand or on the dyno. In neutral, and at a standstill if it is the road. */
  moveTo(load: Load): void {
    this.settle();
    if (load === 'road') this.e.roadSpeed = 0;
    this.e.controls.load = load;
  }

  private settle(): void {
    this.goal = this.e.controls.gear = 0;
    this.doing = 'ride';
  }

  /** Neutral lies between first and second, and the pedal goes straight past it. */
  private beyond(gear: number, dir: number): number | undefined {
    const at = this.order.indexOf(gear) + dir;
    return this.order[at] === 0 ? this.order[at + dir] : this.order[at];
  }

  private rpmIn(gear: number): number {
    return (this.e.roadSpeed * this.e.gearing(gear) * this.e.spec.primary * 60) / TAU;
  }

  /** Starts on the next gear towards the goal, unless the engine would not survive it. */
  private begin(): void {
    const { gear } = this.e.controls;
    if (!this.e.fitted.gearPedal) {
      this.goal = gear;
      return this.refuse('There is nothing to change gear with: the pedal is off.');
    }
    const dir = Math.sign(this.order.indexOf(this.goal) - this.order.indexOf(gear));
    const next = gear && this.goal ? this.beyond(gear, dir)! : this.goal;
    const rpm = this.rpmIn(next);
    if (rpm > this.e.spec.revLimit * 1.03) {
      this.goal = gear;
      this.doing = this.doing === 'ride' ? 'ride' : 'release';
      return this.refuse(`Too fast for gear ${next}: the engine would have to do ${(Math.round(rpm / 100) * 100).toLocaleString('en')} rpm.`);
    }
    this.next = next;
    this.push = dir;
    this.doing = 'pull';
  }

  step(dt: number, want: Hands): void {
    const { e } = this;
    const c = e.controls;
    if (c.load === 'dyno') this.settle();
    this.since += dt;
    if ((this.doing === 'ride' || this.doing === 'launch') && this.goal !== c.gear) this.begin();

    const opening = want.throttle > c.throttle;
    switch (this.doing) {
      case 'ride':
        c.throttle = approach(c.throttle, want.throttle, dt * (opening ? 1.5 : 7));
        c.clutch = approach(c.clutch, want.clutch, dt * (want.clutch > c.clutch ? 7 : 3));
        break;
      case 'pull':
        c.clutch = approach(c.clutch, 1, dt * 18);
        if (want.clutch < 0.9) c.throttle = approach(c.throttle, 0, dt * 20);
        if (c.clutch < 0.98) break;
        c.gear = this.next;
        this.since = 0;
        // With the wheel in the air there is nothing to pull away.
        this.doing = want.clutch > 0.9 ? 'ride' : !c.gear ? 'release' : e.roadSpeed > 1.5 ? 'match' : c.load === 'road' ? 'launch' : 'release';
        break;
      case 'match': {
        const short = e.rpm / this.rpmIn(c.gear) - 1;
        c.throttle = approach(c.throttle, short < -0.05 ? 0.35 : 0, dt * 12);
        if (this.since < 0.1 || (Math.abs(short) > 0.05 && this.since < 0.22)) break;
        this.doing = 'release';
        if (this.goal !== c.gear) this.begin();
        break;
      }
      case 'release':
        c.throttle = approach(c.throttle, want.throttle, dt * 8);
        c.clutch = approach(c.clutch, want.clutch, dt * 9);
        if (c.clutch === want.clutch && c.throttle === want.throttle) this.doing = 'ride';
        break;
      case 'launch': {
        // Lever stays in until the throttle opens, then feeds out as long as the revs hold up.
        c.throttle = approach(c.throttle, want.throttle, dt * (opening ? 1.5 : 7));
        const revs = (e.rpm - e.spec.idle.target * 1.7) / 1200;
        const out = c.throttle > 0.03 ? Math.max(-1, Math.min(1, revs)) * 2.2 : -7;
        c.clutch = Math.max(0, Math.min(1, c.clutch - out * dt));
        if (want.clutch > 0.9) this.doing = 'ride';
        else if (e.roadSpeed > 2 && !e.clutchSlipping) this.doing = 'release';
      }
    }
    const pushing = this.doing === 'pull' || this.since < 0.12;
    c.foot = approach(c.foot, pushing ? this.push : 0, dt * (pushing ? 24 : 7));
  }
}
