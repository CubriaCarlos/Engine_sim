import type { EngineSpec } from '../sim/spec';
import { CB500 } from './cb500/spec';
import { CBF600N } from './cbf600n/spec';
import { CBR600F3 } from './cbr600f3/spec';
import { PS125I } from './ps125i/spec';
import { VFR800 } from './vfr800/spec';
import { VTR1000F } from './vtr1000f/spec';

/** The physics of every engine, free of 3D and DOM so the tests and command-line tools can use it. */
export const SPECS = { cb500: CB500, cbr600f3: CBR600F3, cbf600n: CBF600N, vtr1000f: VTR1000F, vfr800: VFR800, ps125i: PS125I } satisfies Record<string, EngineSpec>;
export type EngineId = keyof typeof SPECS;
