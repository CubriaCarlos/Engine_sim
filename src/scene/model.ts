import { Cams } from '../sim/cam';
import type { EngineSpec } from '../sim/spec';
import { Assembly, type PartText } from './assembly';
import { buildAirbox, buildCarbs, buildCooling, buildExhaust, buildRadiator } from './around';
import { buildBottom } from './bottom';
import { buildGearbox } from './gearbox';
import type { Layout } from './layout';
import { buildPedals } from './pedals';
import { buildChainDrive, buildRearWheel, buildSwingarm } from './rear';
import { buildLeft, buildRight } from './sides';
import { buildTop } from './top';

export type Builder = (a: Assembly) => void;

/** What an engine is drawn from. Swap or add entries to give an engine something of its own. */
export const BUILDERS: Record<string, Builder> = {
  bottom: buildBottom,
  top: buildTop,
  right: buildRight,
  left: buildLeft,
  airbox: buildAirbox,
  carbs: buildCarbs,
  exhaust: buildExhaust,
  radiator: buildRadiator,
  cooling: buildCooling,
  gearbox: buildGearbox,
  chainDrive: buildChainDrive,
  rearWheel: buildRearWheel,
  swingarm: buildSwingarm,
  pedals: buildPedals,
};

export function buildEngine(spec: EngineSpec, layout: Layout, builders = BUILDERS, text: Record<string, PartText> = {}): Assembly {
  const a = new Assembly(spec, new Cams(spec.valves), layout, text);
  for (const build of Object.values(builders)) build(a);
  for (const p of a.parts.values()) {
    const meant = (id: string): string[] => {
      const own = `${id}.${p.bank?.L.NAME}`;
      const ids = a.parts.has(own) ? [own] : a.named(id).map((x) => x.spec.id);
      if (!ids.length) throw new Error(`${p.spec.id} waits for unknown part "${id}"`);
      return ids;
    };
    p.spec.first = p.spec.first?.flatMap(meant);
    if (p.spec.inside) [p.spec.inside] = meant(p.spec.inside);
  }
  for (const id of Object.keys(text)) if (!a.named(id).length) throw new Error(`Wording for unknown part "${id}"`);
  return a;
}
