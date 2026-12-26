import type { Look, Part } from '../scene/assembly';
import type { EngineModel } from '../engines';
import type { P3 } from '../scene/kit';

export interface ViewPreset {
  label: string;
  from: P3;
  at: P3;
  look: (p: Part) => Look;
  /** Clearance magnification that makes sense from here. */
  magnify?: number;
}

export const only = (off: string[], ghost: string[] = []) => (p: Part): Look =>
  off.includes(p.base) ? 'off' : ghost.includes(p.base) ? 'ghost' : 'solid';
export const allGhostBut = (...solid: string[]) => (p: Part): Look => (solid.includes(p.base) ? 'solid' : 'ghost');

const CASTINGS = ['upperCase', 'lowerCase', 'leftCase', 'rightCase', 'gearCover', 'barrel', 'oilPan', 'head', 'headCover', 'coverGasket', 'headGasket', 'rightCover', 'leftCover'];
const PLUMBING = ['airbox', 'filter', 'boots', 'carbs', 'carbTops', 'floatBowls', 'headers', 'silencer', 'radiator', 'thermostat', 'jacketPipe', 'bottomHose', 'fan', 'plugLeads', 'starterMotor', 'oilCooler'];
const CLUTCH_PACK = ['basket', 'plates', 'pressurePlate', 'clutchCentre', 'lifterPlate', 'driveFace', 'variator', 'belt', 'drivenPulley', 'clutchShoes', 'clutchBell', 'finalGears'];
const GEARBOX = ['mainshaft', 'countershaft', 'shiftForks', 'shiftShaft'];
const DRIVE = ['sprocketCover', 'frontSprocket', 'chain', 'rearSprocket', 'rearWheel', 'rearBrake', 'swingarm', 'gearPedal', 'brakePedal'];

const VIEWS: Record<string, ViewPreset> = {
  whole: { label: 'Complete', from: [5.4, 5.6, 21], at: [-4.1, 0.5, 0], look: () => 'solid' },
  covers: { label: 'Covers off', from: [6, 6.2, 10], at: [-0.5, 1.1, 0], look: only(['headCover', 'coverGasket', 'rightCover', 'leftCover']) },
  xray: { label: 'X-ray', from: [7, 3.6, 10.4], at: [-0.7, 0.95, 0], look: (p) => ([...CASTINGS, ...PLUMBING].includes(p.base) ? 'ghost' : 'solid') },
  clutch: { label: 'Clutch', from: [1.4, 2.1, 5.8], at: [-1.15, 0.05, 1.2], magnify: 10, look: only(['rightCover'], ['basket']) },
  valves: { label: 'Valves', from: [2.9, 5.7, 5], at: [0.55, 2.65, 0], magnify: 10, look: only(['headCover', 'coverGasket'], ['thermostat', 'plugLeads', 'head', 'radiator', 'fan', 'camCaps']) },
  carbs: { label: 'Carburettors', from: [-4.4, 4.1, 5.2], at: [-1.35, 2.25, 0], look: only([], ['airbox', 'filter', 'boots', 'carbs', 'carbTops', 'floatBowls', 'thermostat']) },
  bottom: { label: 'Bottom end', from: [6.8, 3.5, 6.6], at: [-0.1, 0.8, 0], look: only([], [...CASTINGS, ...PLUMBING, ...CLUTCH_PACK, ...GEARBOX, ...DRIVE, 'camChain', 'tensioner', 'rotor', 'starterGears', 'oilFilter']) },
  gearbox: { label: 'Gearbox', from: [-5, 3.9, -5.6], at: [-1.6, -0.1, 0], look: allGhostBut(...GEARBOX, 'frontSprocket', 'chain', 'gearPedal') },
  rear: { label: 'Final drive', from: [-7.2, 3.6, -17], at: [-5.8, -0.2, 0], look: only(['sprocketCover'], ['silencer']) },
  gas: { label: 'Gas flow', from: [2.4, 3.4, 13], at: [-1.7, 1.1, 0], look: allGhostBut('pistons', 'valves', 'plugs', 'carbGuts') },
  cooling: { label: 'Cooling', from: [8.6, 4.4, -8.4], at: [0, 1.2, 0], look: allGhostBut('waterPump') },
};

/** The presets, seen from where this engine looks best. */
export const viewsOf = (def: EngineModel): Record<string, ViewPreset> =>
  Object.fromEntries(Object.entries(VIEWS).map(([id, v]) => [id, { ...v, ...def.views?.[id] }]));
