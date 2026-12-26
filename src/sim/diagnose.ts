import type { Engine } from './engine';
import { TAU, type Side } from './spec';

export interface Sign { level: 'note' | 'warn' | 'bad'; text: string }
type Rule = (e: Engine) => Sign | null;

const NAME = { in: 'intake', ex: 'exhaust' } as const;
const say = (level: Sign['level'], text: string): Sign => ({ level, text });
/** "Cylinder 1 is", "Cylinders 2 and 4 are", "Both cylinders are" or nothing. */
const which = (e: Engine, test: (c: Engine['cyl'][0]) => boolean): string | null => {
  const hit = e.cyl.filter(test).map((c) => c.index + 1);
  if (!hit.length) return null;
  if (e.cyl.length === 1) return 'It is';
  if (hit.length === 1) return `Cylinder ${hit[0]} is`;
  if (hit.length === e.cyl.length) return hit.length === 2 ? 'Both cylinders are' : 'All the cylinders are';
  return `Cylinders ${hit.slice(0, -1).join(', ')} and ${hit.at(-1)} are`;
};
const worst = (e: Engine, f: (c: Engine['cyl'][0]) => number) => Math.max(...e.cyl.map(f));
const valves = (e: Engine, f: (lash: number, side: Side, c: number, k: number) => Sign | null): Sign | null => {
  for (const { index: c } of e.cyl) for (const side of ['ex', 'in'] as const) for (const k of e.spec.pair) {
    const s = f(e.hotLash(c, side, k), side, c, k);
    if (s) return s;
  }
  return null;
};
const warm = (e: Engine) => e.tCool > 273 + 70;
const cruising = (e: Engine) => e.running && e.rpm > 0.55 * e.spec.idle.target;
/** A belt drive has nothing to take out of gear. */
const inGear = (e: Engine) => e.gear > 0 && !e.spec.cvt;

/** What a good mechanic would notice from beside the bench. Symptoms, not causes. */
export const SIGNS: Record<string, Rule> = {
  killed: (e) => (!e.controls.ignition ? say('note', 'Kill switch is off, so there is no spark.') : null),
  noSpark: (e) => (e.controls.ignition && !e.fitted.spark ? say('bad', 'No spark: the ignition is not all there.') : null),
  noPlugs: (e) => (e.fitted.plug.includes(false) ? say('bad', 'Plug holes are open. It spins freely and makes no compression.') : null),
  noFuel: (e) => (e.spec.injection && [...e.fitted.injectors, ...e.fitted.carbs].includes(false) ? say('bad', `No petrol${e.fitted.injectors.includes(true) && e.fitted.carbs.includes(true) ? ' for some cylinders' : ''}: the injection is not all there.`) : null),
  cold: (e) => (e.spec.jets && !e.running && e.tHead < 308 && e.controls.choke < 0.4 ? say('note', 'Stone cold. It will want the choke.') : null),
  flooded: (e) =>
    !e.running && e.cyl.some((c) => c.afr > 0 && c.afr < 6.4) ? say('warn', `Smells of petrol: flooded. ${e.spec.jets ? 'Choke off, throttle open,' : 'Throttle open,'} and crank it clear.`) : null,
  flat: (e) => (e.battery < 10.9 && !e.running ? say('note', 'The starter is dragging the battery down. Let go of the button now and then.') : null),
  heldOpen: (e) =>
    valves(e, (l, side, c) => (l <= 0 ? say('bad', `${e.cyl.length > 1 ? `An ${NAME[side]} valve on cylinder ${c + 1}` : `The ${NAME[side]} valve`} is not closing fully at this temperature. Compression leaks past it.`) : null)),
  noisy: (e) =>
    cruising(e) ? valves(e, (l, side) => (l > e.spec.lash[side].nominal + 0.08 ? say('warn', 'Sharp ticking from the head, in step with the cams.') : null)) : null,
  camChain: (e) => (cruising(e) && e.chainSlaps().length ? say('warn', 'Rattling tick from the cam chain tunnel, different every time. It gets louder as the oil warms.') : null),
  lean: (e) => {
    const who = cruising(e) && which(e, (c) => c.afr > 15.7 && c.afr < 60);
    return who ? say('warn', `${who} running lean, ${worst(e, (c) => (c.afr < 60 ? c.afr : 0)).toFixed(1)} to 1.`) : null;
  },
  rich: (e) => {
    const who = cruising(e) && e.controls.choke < 0.1 && which(e, (c) => c.afr < 10.9);
    return who ? say('warn', `${who} running rich, ${(-worst(e, (c) => -c.afr)).toFixed(1)} to 1. That soots the plugs.`) : null;
  },
  choke: (e) => (e.running && warm(e) && e.controls.choke > 0.15 ? say('warn', 'Choke is still out on a warm engine.') : null),
  misfire: (e) => {
    // A beat or two always goes missing as the throttle snaps open after a gear change.
    const some = e.controls.load === 'road' || inGear(e) ? 0.25 : 0.12;
    const who = cruising(e) && which(e, (c) => c.misfire > some);
    return who ? say('warn', `${who} missing ${Math.round(worst(e, (c) => c.misfire) * 100)}% of the beats.`) : null;
  },
  uneven: (e) => {
    if (!cruising(e) || e.controls.throttle > 0.05 || e.rpm > 1.6 * e.spec.idle.target) return null;
    const work = e.cyl.map((c) => c.imep);
    const top = Math.max(...work);
    if (top - Math.min(...work) <= 0.45 * Math.max(top, 0.6e5)) return null;
    const pulling = work.flatMap((w, i) => (w > top * 0.75 ? [i + 1] : []));
    return say('warn', `${pulling.length > 1 ? `Cylinders ${pulling.slice(0, -1).join(', ')} and ${pulling.at(-1)} are` : `Cylinder ${pulling[0]} is`} doing most of the work at idle.`);
  },
  idle: (e) => {
    const at = Math.round(e.rpm / 10) * 10;
    if (!e.running || !warm(e) || e.controls.throttle > 0 || e.controls.choke > 0 || e.controls.load !== 'free' || inGear(e)) return null;
    return Math.abs(e.rpm - e.spec.idle.target) > e.spec.idle.tol + 60 ? say('warn', `Idles at ${at.toLocaleString('en')} rpm. ${e.spec.est?.includes('idle') ? 'It should be about' : 'The book says'} ${e.spec.idle.target.toLocaleString('en')}, give or take ${e.spec.idle.tol}.`) : null;
  },
  knock: (e) => (e.cyl.some((c) => c.knock > 0.06) ? say('bad', 'Pinking: metallic rattle under load. The mixture is going off by itself.') : null),
  slip: (e) => {
    const lost = e.rpm - (e.shaft * 60 * e.ratio) / TAU;
    // A centrifugal clutch slips every time it pulls away. By this speed a healthy one has long closed.
    const shut = !e.spec.cvt || e.omega / e.ratio > 2.2 * e.spec.cvt.bite;
    return e.slipFor > 0.8 && shut && e.running && e.fitted.clutch && lost > 150 ? say('warn', `Clutch is slipping: ${Math.round(lost / 10) * 10} rpm never reach the output shaft.`) : null;
  },
  vtec: (e) => (e.running && e.spec.vtec && !e.allValves && e.rpm > e.spec.vtec.on + 500 ? say('warn', 'Past the VTEC change-over, but still running on half its valves.') : null),
  belt: (e) => {
    const { cvt } = e.spec;
    return cvt && e.running && e.controls.load === 'road' && e.controls.throttle > 0.9 && e.rpm > e.spec.redline - 700 && e.ratio > cvt.high * 1.15
      ? say('warn', `It has run out of gearing: ${Math.round(e.rpm / 100) * 100} rpm at only ${Math.round(e.roadSpeed * 3.6)} km/h.`) : null;
  },
  clutchHot: (e) => (e.clutchTemp > 460 ? say('bad', `${e.spec.cvt ? 'The clutch is' : 'Clutch plates are'} at ${Math.round(e.clutchTemp - 273)} °C and fading.`) : null),
  hot: (e) => (e.tCool > 273 + e.spec.thermo.lamp ? say('bad', 'Overheating. The temperature lamp is on.') : null),
  noDrive: (e) => ((e.controls.load === 'road' || inGear(e)) && !e.fitted.drive ? say('bad', 'Nothing turns the back wheel: part of the way there is off.') : null),
  noBrake: (e) => (e.controls.stop > 0.1 && !e.fitted.rearBrake ? say('bad', `The back brake does nothing: part of it is off.${e.controls.load === 'road' ? ' You are stopping on the front one alone.' : ''}`) : null),
  noFlow: (e) => (e.running && !(e.fitted.waterPump && e.fitted.radiator) ? say('bad', 'No coolant is going round.') : null),
  // In gear every tug of the driveline rocks the engine too, so this is only judged in neutral.
  shake: (e) => (e.running && e.controls.load !== 'road' && !inGear(e) && e.shake > (e.rpm < 2000 ? 32 : (e.spec.mech.buzz ?? 1) * (22 + Math.max(0, e.rpm - 2800) * 0.005)) ? say('warn', `Shaking harder than it should, ${Math.round(e.shake)} mm/s at the bars.`) : null),
  breather: (e) => (e.running && Math.max(...e.tune.blowby) > 0.65 ? say('warn', `Puffing from the crankcase breather: gas is getting past ${e.cyl.length > 1 ? 'a piston. The pressure trace shows which.' : 'the piston.'}`) : null),
  smoke: (e) => (e.smoke > 0.25 ? say('warn', 'Black smoke from the silencer.') : null),
};

const RANK = { bad: 0, warn: 1, note: 2 };
export const diagnose = (e: Engine): Sign[] =>
  e.fitted.complete ? Object.values(SIGNS).flatMap((f) => f(e) ?? []).sort((a, b) => RANK[a.level] - RANK[b.level]) : [];
