import type { EngineSpec } from '../sim/spec';
import { chainR, pitchR, type Circle, type P2, type P3 } from './kit';

/*
 * Millimetres. Three frames, each inside the one before:
 *   engine  X forward, Y up, Z to the rider's right, crank on the origin
 *   upper   leaned forward with the cylinders
 *   head    upper, slid along the cylinders so the top of the block is always at HEAD_DECK
 * The head frame lets every engine share the head, valve gear and carburettor drawings.
 * A V engine has the last two once per row. In a mirrored row their X points backwards, so its intakes face the valley too.
 */
export const HEAD_DECK = 170;

/** Common to every engine so far. */
const SHARED = {
  HEAD_BASE: HEAD_DECK + 1.4,
  HEAD_TOP: 268,
  PUMP_PITCH: 6.35,
  START_MODULE: 2.5,
  CAM_PITCH: 6.35,
  /** Valve gear: distance along the stem from the seat, and the cam's base circle. */
  S_BUCKET_TOP: 90.5,
  CAM_BASE_R: 15,
};

/** The numbers the rest of an engine is measured from. */
export interface Basics {
  /** Forward lean of the cylinders, degrees. */
  TILT_DEG: number;
  /** Piston pin to crown. */
  CROWN_H: number;
  /** Primary gear tooth size; with the tooth counts it sets the crank to clutch distance. */
  MODULE: number;
  /** How much deeper (each side) and wider (each end) the block and head are than a CB500's. */
  GROW: { x: number; left: number; right: number };
  /** Valve seat offset from the cylinder axis, and half the spacing of a pair of valves. */
  SEAT_X: number;
  VALVE_DZ: { in: number; ex: number };
  /** Direction from crank to starter idler, and from idler to motor, degrees. */
  IDLER_DEG: number;
  MOTOR_DEG: number;
  /** Oil pump shaft from the clutch shaft. */
  PUMP_AT?: P2;
  /** Slope of the carburettors or throttle bodies in the head frame, rad. */
  CARB_AXIS?: number;
  /** How much longer the intake boots are than a CB500's. */
  BOOT?: number;
  /** Size of the carburettors or throttle bodies against a CB500's. */
  CARB_K?: number;
}

/** Cylinders that share a head. Whatever is left out is the same as the rest of the engine. */
export interface RowSpec {
  /** Goes on the end of its parts' names. */
  NAME: string;
  CYL: number[];
  /** −1 turns the row round. */
  DIR: 1 | -1;
  basics: Partial<Basics> & Pick<Basics, 'TILT_DEG'>;
  shapes: Partial<Shapes>;
}

/** A stretch of crankcase of constant section. */
export interface Shell { z: [number, number]; upper: P2[]; lower: P2[] }

/** Gas and coolant routes in the engine frame, shared by the pipework and the flow particles. */
export interface Routes {
  /** One per cylinder. */
  header: P3[][];
  /** Pipe to each silencer, and the silencer itself from end to end. */
  outlets: { tail: P3[]; can: P3[] }[];
  hoseTop: P3[];
  hoseHead: P3[];
  hoseBottom: P3[];
  hosePump: P3[];
  /** Air on its way to the inlet of the carburettor at `z`. */
  air: (z: number, cyl: number) => P3[];
  /** Coolant inside the engine, up to where `hoseHead` starts. */
  jacket: P3[];
  /** Coolant inside the radiator, and from the lower hose to the pump. */
  radiator: P3[];
  pumpInlet: P3[];
  oil: P3[];
  smoke: P3[];
  /** Leave out with a hydraulic clutch. */
  clutchCable?: P3[];
}

/** Shapes and positions that belong to one engine. Plan views are (x, −z). */
export interface Shapes {
  WEB_R: number;
  CHAIN_Z: number;
  /** Pressed together round one-piece rods, on ball bearings. */
  PRESSED_CRANK?: boolean;
  /** The primary drive gear is cut into the crank instead of bolted to its end. */
  INTEGRAL_PRIMARY?: boolean;
  /** Everything on that side is drawn where a CB500 has it, then moved this far along the crank. */
  LEFT_DZ: number;
  RIGHT_DZ: number;
  CLUTCH_DZ: number;
  /** Diameter of the clutch pack against a CB500's. */
  CLUTCH_K: number;
  LOBE_W: number;
  /** Crank journals between the webs, left to right. */
  JOURNALS: [number, number][];
  /** Main bearing walls, and how far back each can reach without meeting the clutch. */
  MAINS: { z: number; back: number }[];
  SADDLE_FRONT: number;
  SHELLS: Shell[];
  /** Cross walls. `holes` are [x, radius] on the crank plane, front to back. */
  WALLS: (Shell & { holes: P2[] })[];
  /** Seen from above, (x, −z). Leave out `inner` when the outer line already goes round both edges, as on a flange that is open somewhere. */
  FLANGE: { outer: P2[]; inner?: P2[] };
  CASE_BOLTS: P2[];
  /** Gasket faces of the side covers and the bearing plates behind them, anticlockwise. */
  RIGHT_OUTLINE: Circle[];
  LEFT_OUTLINE: Circle[];
  RIGHT_RIM: [number, number];
  LEFT_RIM: [number, number];
  /** `front` cuts the plate off there instead, where the last big end needs the room. */
  RIGHT_PLATE: { z: [number, number] } & ({ crankHole: number } | { front: number });
  LEFT_PLATE: [number, number];
  BLOCK_Y: number;
  FINS: { block: number; head: number };
  PAN: { line: P2[]; y: number; z: [number, number]; plate: { outer: P2[]; inner: P2[] }; ribs: number[]; bolts: P2[]; drain: P3 };
  STRAINER: P3;
  FILTER: P2;
  FILTER_Z?: number;
  GALLERY: P3[];
  COVER_BOLTS: P2[];
  HEAD_BOLTS: P2[];
  /** Ignition coils: position along the crank and the cylinders each one fires. `at` moves one from behind the head. None if they sit in the plug caps. */
  COILS: { z: number; cyl: number[]; at?: P2 }[];
  /** Clutch bulge on the right cover, (radius, z), and the opening it sits in. */
  DOME: { hole: number; line: P2[] };
  LEVER: { y: number; z: number };
  /** Where its lugs sit on top of the case. None if it hangs somewhere else. */
  MOTOR_FEET: number[];
  IDLE_KNOB_Z: number;
  HEADER_R: number;
  /** Pipe to the silencer, if it is not 24. */
  TAIL_R?: number;
  /** Where the header pipes meet. */
  COLLECTOR?: P3;
  /** For the shared radiator across the front. Engines that bring their own drawing leave these out. */
  RADIATOR?: { at: P2; half: number; inletZ: number; outletZ: number; k?: number };
  FAN?: P2;
  /** One radiator each side of the engine, with the fan on the left: middle, half length, half height and the hoses that join them. */
  SIDE_RADIATORS?: { at: P3; w: number; h: number; links: P3[][] };
  THERMOSTAT: P3;
  /** Distance between the gearbox shafts, and the walls they run between. The teeth and `scene/gearbox.ts` settle the rest. */
  GEARBOX?: { c: number; z: [number, number] };
  /** Middle of the chain, or of the wheel if there is none, where the swingarm pivots, and how wide the rim is. The length of a chain puts the axle where it is. */
  REAR: { z: number; pivot: P2; rim: number; spokes: number; brake: { kind: 'disc' | 'drum'; dia: number } };
  /** Tops of the stand's rear posts. */
  PROPS: P3[];
  ROUTES: Routes;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

function measure(spec: EngineSpec, b: Basics, { NAME, CYL, DIR }: Pick<RowSpec, 'NAME' | 'CYL' | 'DIR'>) {
  const t = spec.teeth;
  const TILT = rad(b.TILT_DEG);
  const CRANK_R = spec.crankR * 1000;
  const ROD_L = spec.rod * 1000;
  const DECK = CRANK_R + ROD_L + b.CROWN_H + 0.2;
  const HEAD_Y = DECK - HEAD_DECK;
  const CLUTCH_X = -(pitchR(t.primaryDrive, b.MODULE) + pitchR(t.primaryDriven, b.MODULE));
  const polar = (d: number, deg: number): P2 => [d * Math.cos(rad(deg)), d * Math.sin(rad(deg))];
  const IDLER = polar(pitchR(t.starterDriven + t.starterPinion, SHARED.START_MODULE), b.IDLER_DEG);
  const [mx, my] = polar(pitchR(t.starterWheel + t.starterMotor, 1.5), b.MOTOR_DEG);
  const VALVE_TILT = rad(15);
  const SEAT = { x: b.SEAT_X, y: HEAD_DECK + 10 };
  const S_CAM = SHARED.S_BUCKET_TOP + SHARED.CAM_BASE_R;
  const CARB_AXIS = b.CARB_AXIS ?? -0.09;
  const BOOT = b.BOOT ?? 0;
  const CARB_K = b.CARB_K ?? 1;
  const [pumpX, pumpY] = b.PUMP_AT ?? [24, -75.2];
  /** Head frame → engine frame. */
  const up = (x: number, y: number): P2 => [
    DIR * x * Math.cos(TILT) + (y + HEAD_Y) * Math.sin(TILT),
    -DIR * x * Math.sin(TILT) + (y + HEAD_Y) * Math.cos(TILT),
  ];
  /** Where the carburettors bolt on, head frame. */
  const PORT: P2 = [-(72 + b.GROW.x), 208];
  return {
    ...SHARED,
    ...b,
    NAME, CYL, DIR, CARB_AXIS, BOOT, CARB_K,
    TILT, CRANK_R, ROD_L, DECK, HEAD_Y, CLUTCH_X, IDLER, VALVE_TILT, SEAT, up, PORT,
    BORE_R: spec.bore * 500,
    CYL_Z: CYL.map((c) => spec.cylZ[c] * 1000),
    BAL: [t.balancer ? pitchR(t.primaryDrive, b.MODULE) + pitchR(t.balancer, b.MODULE) : 0, 0] as P2,
    OIL_PUMP: [CLUTCH_X + pumpX, pumpY] as P2,
    OIL_DRIVE_R: chainR(t.oilPumpDrive, SHARED.PUMP_PITCH),
    OIL_DRIVEN_R: chainR(t.oilPumpDriven, SHARED.PUMP_PITCH),
    MOTOR: [IDLER[0] + mx, IDLER[1] + my] as P2,
    CAM_SPROCKET_R: chainR(t.camSprocket, SHARED.CAM_PITCH),
    CRANK_SPROCKET_R: chainR(t.crankSprocket, SHARED.CAM_PITCH),
    CAM_X: SEAT.x + S_CAM * Math.sin(VALVE_TILT),
    CAM_Y: SEAT.y + S_CAM * Math.cos(VALVE_TILT),
    /** Left and right ends of something that reaches `z` on a CB500. */
    zL: (z: number) => -(z + b.GROW.left),
    zR: (z: number) => z + b.GROW.right,
    /** Distance from the head to the open end of the carburettors or throttle bodies. */
    MOUTH: 127 * CARB_K + BOOT,
    /** Point along the intake tract, `d` upstream of the head face, in the engine frame. */
    tract: (d: number): P2 => up(PORT[0] - d * Math.cos(CARB_AXIS), PORT[1] - d * Math.sin(CARB_AXIS)),
  };
}
export type Measured = ReturnType<typeof measure>;
/** The engine as one row of cylinders sees it. */
export type Row = Measured & Shapes;
export type Layout = Row & { ROWS: Row[] };

export function layout(spec: EngineSpec, basics: Basics, shapes: (m: Measured, rows: Measured[]) => Shapes, rows: RowSpec[] = []): Layout {
  const all = measure(spec, basics, { NAME: '', CYL: [...spec.fireAt.keys()], DIR: 1 });
  const each = rows.map((r) => measure(spec, { ...basics, ...r.basics }, r));
  const s = shapes(all, each);
  const whole = { ...all, ...s };
  return { ...whole, ROWS: rows.length ? each.map((m, i) => ({ ...m, ...s, ...rows[i].shapes })) : [whole] };
}
