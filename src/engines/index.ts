import type { Assembly, System } from '../scene/assembly';
import type { EngineSpec } from '../sim/spec';
import type { ViewPreset } from '../ui/views';
import { cb500 } from './cb500';
import { cbf600n } from './cbf600n';
import { cbr600f3 } from './cbr600f3';
import { ps125i } from './ps125i';
import type { EngineId } from './specs';
import { vfr800 } from './vfr800';
import { vtr1000f } from './vtr1000f';

export interface EngineModel {
  spec: EngineSpec;
  /** Short name for the picker. */
  label: string;
  build: () => Assembly;
  /** What differs from the shared view presets: camera, name or what they show. */
  views?: Record<string, Partial<ViewPreset>>;
  /** Groups in the strip-down list that need another name here. */
  systems?: Partial<Record<System, string>>;
}

/** Every engine that can go on the bench. The page opens on the CB500 unless its address ends in `?engine=<id>`. */
export const ENGINES: Record<EngineId, EngineModel> = { cb500, cbr600f3, cbf600n, vtr1000f, vfr800, ps125i };
