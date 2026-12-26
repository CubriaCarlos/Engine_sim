import type { P2, P3 } from '../../scene/kit';
import { layout } from '../../scene/layout';
import { valleyAir } from '../../scene/vee';
import { VTR1000F } from './spec';

/*
 * No drawing with dimensions turned up, so positions are est. from photographs and the published bore, stroke and gears.
 * Both rods share the only crank pin. The front cylinder has its cam chain on the left, the rear one on the right.
 */
const UPPER: P2[] = [[72, 0], [92, -11], [29, 98], [-98, 27], [-112, 46], [-158, 46], [-172, 61], [-224, 61], [-254, 34], [-260, 0]];
const LOWER: P2[] = [[-260, 0], [-257, -28], [-237, -79], [-202, -104], [20, -104], [50, -70], [70, -34], [72, 0]];
const HOLES = (clutch: number): P2[] => [[0, 24], [clutch, 22], [clutch - 66, 24]];

/** What the two cylinders have in common, given where their bores and the ends of their heads are. */
const row = (z: number, left: number, right: number) => ({
  COVER_BOLTS: [-66, 66].flatMap((x): P2[] => [[x, -left], [x, right]]),
  HEAD_BOLTS: [-66, 66].flatMap((x): P2[] => [[x, z - 38], [x, z + 38]]),
});

export const VTR1000F_LAYOUT = layout(VTR1000F, {
  TILT_DEG: 60,
  CROWN_H: 30,
  MODULE: 2.25,
  GROW: { x: 8, left: -5, right: -5 },
  SEAT_X: 20,
  VALVE_DZ: { in: 20, ex: 17.5 },
  IDLER_DEG: -38,
  MOTOR_DEG: -10,
  CARB_AXIS: -Math.PI / 4,
  BOOT: 26,
  CARB_K: 1.25,
}, ({ CLUTCH_X, IDLER, MOTOR, OIL_PUMP }, [front, rear]) => ({
  WEB_R: 52,
  CHAIN_Z: -73,
  LEFT_DZ: -8,
  RIGHT_DZ: 8,
  CLUTCH_DZ: 8,
  CLUTCH_K: 1,
  LOBE_W: 7,
  JOURNALS: [[-62, -38], [38, 62]],
  MAINS: [-49, 49].map((z) => ({ z, back: -62 })),
  SADDLE_FRONT: 68,
  SHELLS: [{ z: [-104.5, 104.5], upper: UPPER, lower: LOWER }],
  WALLS: [{ z: [82, 86.6], upper: UPPER, lower: LOWER, holes: HOLES(CLUTCH_X) }, { z: [-86.6, -82], upper: UPPER, lower: LOWER, holes: HOLES(CLUTCH_X) }],
  FLANGE: {
    outer: [[79, -111], [79, 111], [-267, 111], [-267, -111]],
    inner: [[66, -98], [66, 98], [-254, 98], [-254, -98]],
  },
  CASE_BOLTS: [[-243, -104], [-150, -104], [74, -60], [74, 0], [74, 60], [-243, 104], [-262, -40], [-262, 40]],
  RIGHT_OUTLINE: [
    { x: 4, y: 0, r: 60 },
    { x: CLUTCH_X, y: 0, r: 97 },
    { x: OIL_PUMP[0], y: OIL_PUMP[1] + 4, r: 34 },
  ],
  LEFT_OUTLINE: [
    { x: 0, y: 0, r: 76 },
    { x: IDLER[0], y: IDLER[1], r: 47 },
    { x: MOTOR[0], y: MOTOR[1], r: 20 },
  ],
  RIGHT_RIM: [88, 105],
  LEFT_RIM: [-105, -86],
  RIGHT_PLATE: { z: [87, 92], crankHole: 24 },
  LEFT_PLATE: [-92, -87],
  BLOCK_Y: 74,
  FINS: { block: 0, head: 0 },
  PAN: {
    line: [[-162, -104], [-150, -146], [-6, -152], [12, -132], [18, -104]],
    y: -104,
    z: [-80, 80],
    plate: { outer: [[-176, -92], [30, -92], [30, 92], [-176, 92]], inner: [[-160, -78], [16, -78], [16, 78], [-160, 78]] },
    ribs: [-120, -85, -50, -15],
    bolts: [[-168, -84], [-120, -86], [-72, -86], [-24, -86], [23, -84], [-168, 84], [-120, 86], [-72, 86], [-24, 86], [23, 84]],
    drain: [-30, -153, -40],
  },
  STRAINER: [-88, 0, 20],
  FILTER: [54, -66],
  FILTER_Z: 70,
  GALLERY: [[-60, -92, 40], [-20, -96, 40], [16, -90, 52], [44, -66, 66]],
  ...row(0, 73, 73),
  COILS: [],
  DOME: { hole: 88, line: [[91, 119], [95, 124], [92.5, 128], [91, 172], [89, 192], [83, 203], [72, 208.5], [58, 210], [54, 208.4], [0, 209.2]] },
  LEVER: { y: 0, z: 168 },
  MOTOR_FEET: [],
  IDLE_KNOB_Z: 26,
  HEADER_R: 22,
  COLLECTOR: [-200, -174, 0],
  SIDE_RADIATORS: {
    at: [232, 190, 140], w: 64, h: 104,
    links: [
      [[64, 218, 48], [74, 200, 12], [80, 200, -60], [104, 256, -112], [142, 297, -138]],
      [[142, 83, 138], [156, 34, 130], [226, 8, 104], [288, 6, 44], [288, 6, -44], [226, 8, -104], [156, 34, -130], [142, 83, -138]],
    ],
  },
  THERMOSTAT: [42, 212, 48],
  GEARBOX: { c: 66, z: [-82, 82] },
  REAR: { z: -124, pivot: [-352, 2], rim: 140, spokes: 3, brake: { kind: 'disc', dia: 220 } },
  PROPS: [[-352, -24, -72], [-352, -24, 72]],
  ROUTES: {
    header: [
      [[...front.up(78, 189), front.CYL_Z[0]], [230, -14, -12], [222, -84, -12], [180, -150, -12], [96, -181, -10], [0, -184, -6], [-110, -180, 0], [-194, -174, 0]],
      [[...rear.up(78, 189), rear.CYL_Z[0]], [-250, 92, 11], [-292, 40, 10], [-300, -14, 8], [-284, -66, 6], [-240, -116, 4], [-204, -146, 2], [-200, -170, 0]],
    ],
    outlets: [-1, 1].map((s) => ({
      tail: [[-200, -174, 0], [-318, -170, s * 26], [-388, -146, s * 138], [-430, -104, s * 204]] as P3[],
      can: [[-430, -104, s * 204], [-806, 128, s * 226]] as P3[],
    })),
    hoseTop: [[142, 297, 138], [122, 284, 126], [96, 240, 84], [66, 218, 48]],
    hoseHead: [[...rear.up(-82, 200), 34], [-16, 232, 44], [4, 222, 49], [21, 218, 48]],
    hoseBottom: [[142, 83, -138], [150, 20, -152], [142, -50, -172], [96, -112, -180], [10, -124, -166], [-70, -112, -140], [-98, -98, -126]],
    hosePump: [[-66, -63, -126], [-38, -96, -134], [30, -106, -130], [96, -112, -116], [150, -92, -72], [172, -54, -24], [168, -22, 0]],
    air: (_, cyl) => valleyAir([front, rear], cyl),
    jacket: [[...front.up(80, 118), 0], [...front.up(30, 104), -60], [...front.up(-60, 120), -20], [-20, 104, 0], [...rear.up(40, 120), 60], [...rear.up(62, 180), 20], [...rear.up(-40, 196), 30]],
    radiator: [[232, 280, -140], [280, 240, -146], [184, 200, -134], [280, 150, -146], [184, 104, -134]],
    pumpInlet: [[-106, -76, -118]],
    oil: [[-88, -138, 20], [-88, -104, 20], [...OIL_PUMP, 63], [-20, -96, 40], [44, -66, 66], [112, -98, 70], [66, -58, 70], [10, -6, 48], [0, 6, 48], [-40, 60, 60], [...rear.up(-60, 210), 40], [...rear.up(-47, 282), 60], [...rear.up(47, 282), 0], [...rear.up(60, 100), 60], [-20, -40, 40], [-60, -130, -20]],
    smoke: [[-812, 132, 226], [-920, 196, 236], [-1040, 296, 230], [-1130, 446, 246]],
  },
}), [
  { NAME: 'front', CYL: [0], DIR: 1, basics: { TILT_DEG: 60, GROW: { x: 8, left: -5, right: -52 } }, shapes: { CHAIN_Z: -73, ...row(-11.5, 73, 26), COILS: [{ z: -11.5, cyl: [0], at: [58, 368] }] } },
  { NAME: 'rear', CYL: [1], DIR: -1, basics: { TILT_DEG: -30, GROW: { x: 8, left: -52, right: -5 } }, shapes: { CHAIN_Z: 73, ...row(11.5, 26, 73), COILS: [{ z: 11.5, cyl: [1], at: [58, 368] }] } },
]);
