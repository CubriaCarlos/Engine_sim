import type { P2, P3 } from '../../scene/kit';
import { layout } from '../../scene/layout';
import { valleyAir } from '../../scene/vee';
import { VFR800 } from './spec';

/*
 * No drawing with dimensions turned up, so positions are est. from photographs and the published bore, stroke and gears.
 * Left to right: alternator, two crank pins with a rear and a front rod on each, rear cam chain, front cam chain, clutch.
 */
const UPPER: P2[] = [[64, 0], [80, -6], [-2, 111], [-104, 40], [-112, 46], [-124, 55], [-180, 55], [-204, 30], [-209, 0]];
const LOWER: P2[] = [[-209, 0], [-206, -26], [-192, -70], [-155, -95], [24, -95], [48, -62], [61, -30], [64, 0]];

/** What the rows have in common, given where their bores and the ends of their heads are. */
const row = (z: number[], left: number, right: number) => ({
  COVER_BOLTS: [-58, 58].flatMap((x): P2[] => [[x, -left], [x, right]]),
  HEAD_BOLTS: [-54, 54].flatMap((x) => z.flatMap((c): P2[] => [[x, c - 36], [x, c + 36]])),
  COILS: [],
});

export const VFR800_LAYOUT = layout(VFR800, {
  TILT_DEG: 55,
  CROWN_H: 25,
  MODULE: 2,
  GROW: { x: -2, left: 4, right: 32 },
  SEAT_X: 14.5,
  VALVE_DZ: { in: 15, ex: 14 },
  IDLER_DEG: -48,
  MOTOR_DEG: 14,
  PUMP_AT: [2, -86],
  CARB_AXIS: -Math.PI / 4,
  BOOT: 12,
}, ({ CLUTCH_X, IDLER, MOTOR, OIL_PUMP }, [rear, front]) => {
  const holes: P2[] = [[0, 24], [CLUTCH_X, 22], [CLUTCH_X - 58, 24]];
  const riser: P3[] = [[-150, -172, 14], [-214, -178, 72], [-300, -152, 132], [-350, -56, 132], [-366, 70, 122], [-372, 220, 104]];
  return {
    WEB_R: 46,
    CHAIN_Z: 104.5,
    LEFT_DZ: -12,
    RIGHT_DZ: 36,
    CLUTCH_DZ: 36,
    CLUTCH_K: 0.8,
    LOBE_W: 5,
    JOURNALS: [[-102, -83], [-7, 7], [83, 99]],
    MAINS: [-92, 0, 92].map((z) => ({ z, back: -60 })),
    SADDLE_FRONT: 60,
    SHELLS: [{ z: [-108.5, 132.5], upper: UPPER, lower: LOWER }],
    WALLS: [{ z: [94, 98.6], upper: UPPER, lower: LOWER, holes }, { z: [-98.6, -94], upper: UPPER, lower: LOWER, holes }],
    FLANGE: {
      outer: [[71, -134], [71, 115], [-216, 115], [-216, -134]],
      inner: [[58, -122], [58, 102], [-203, 102], [-203, -122]],
    },
    CASE_BOLTS: [[-187, -108], [-110, -108], [66, -50], [66, 10], [66, 70], [66, 118], [-211, -50], [-211, 50]],
    RIGHT_OUTLINE: [
      { x: 4, y: 0, r: 52 },
      { x: CLUTCH_X, y: 0, r: 80 },
      { x: OIL_PUMP[0], y: OIL_PUMP[1] + 4, r: 32 },
    ],
    LEFT_OUTLINE: [
      { x: 0, y: 0, r: 76 },
      { x: IDLER[0], y: IDLER[1], r: 44 },
      { x: MOTOR[0], y: MOTOR[1], r: 20 },
    ],
    RIGHT_RIM: [122, 133],
    LEFT_RIM: [-109, -91],
    RIGHT_PLATE: { z: [121, 126], crankHole: 24 },
    LEFT_PLATE: [-96, -91],
    BLOCK_Y: 62,
    FINS: { block: 0, head: 0 },
    PAN: {
      line: [[-132, -95], [-120, -140], [-2, -150], [16, -130], [22, -95]],
      y: -95,
      z: [-88, 104],
      plate: { outer: [[-146, -118], [34, -118], [34, 100], [-146, 100]], inner: [[-130, -102], [20, -102], [20, 86], [-130, 86]] },
      ribs: [-105, -75, -45, -15],
      bolts: [[-138, -92], [-95, -94], [-55, -94], [-15, -94], [27, -92], [-138, 109], [-95, 110], [-55, 110], [-15, 110], [27, 109]],
      drain: [-20, -151, -40],
    },
    STRAINER: [-58, 6, 20],
    FILTER: [42, -70],
    FILTER_Z: 74,
    GALLERY: [[-62, -90, 48], [-24, -86, 44], [16, -84, 50], [38, -70, 66]],
    ...row([0], 60, 60),
    DOME: { hole: 71, line: [[73, 119], [77, 124], [74.5, 128], [73, 155], [71, 175], [65, 186], [56, 191.5], [46, 193], [43, 191.4], [0, 192.2]] },
    LEVER: { y: 0, z: 168 },
    MOTOR_FEET: [],
    IDLE_KNOB_Z: 0,
    HEADER_R: 15,
    COLLECTOR: [-150, -172, 14],
    SIDE_RADIATORS: {
      at: [218, 188, 160], w: 62, h: 104,
      links: [
        [[50, 176, -8], [58, 184, 40], [70, 200, 98], [98, 252, 142], [130, 295, 158]],
        [[130, 81, 158], [146, 30, 152], [214, 2, 118], [262, -4, 50], [262, -4, -50], [214, 2, -118], [146, 30, -152], [130, 81, -158]],
      ],
    },
    THERMOSTAT: [28, 170, -8],
    GEARBOX: { c: 58, z: [-94, 94] },
    REAR: { z: -128, pivot: [-284, -4], rim: 140, spokes: 5, brake: { kind: 'disc', dia: 256 } },
    PROPS: [[-284, -30, -72], [-284, -30, 72]],
    ROUTES: {
      header: [
        [[...rear.up(68, 189), -56], [-206, 58, -56], [-240, -6, -52], [-226, -90, -42], [-196, -154, -18], [-146, -178, 8]],
        [[...front.up(68, 189), -34], [186, -10, -34], [184, -76, -32], [158, -134, -26], [96, -170, -14], [10, -181, 0], [-140, -178, 10]],
        [[...rear.up(68, 189), 34], [-206, 58, 34], [-240, -6, 34], [-226, -90, 32], [-196, -154, 28], [-146, -170, 18]],
        [[...front.up(68, 189), 56], [186, -10, 56], [186, -76, 56], [162, -134, 52], [100, -170, 42], [10, -181, 32], [-140, -170, 18]],
      ],
      outlets: [
        { tail: [...riser, [-398, 334, 88], [-446, 396, 82]], can: [[-446, 396, 82], [-812, 480, 96]] },
        { tail: [...riser, [-386, 306, 62], [-402, 362, -10], [-424, 388, -66], [-446, 396, -82]], can: [[-446, 396, -82], [-812, 480, -96]] },
      ],
      hoseTop: [[130, 295, -158], [100, 254, -140], [72, 204, -92], [58, 184, -44], [52, 176, -8]],
      hoseHead: [[...rear.up(-74, 200), -10], [-26, 190, -10], [-8, 180, -9], [7, 176, -8]],
      hoseBottom: [[130, 81, -158], [138, 20, -172], [130, -56, -184], [84, -122, -188], [0, -140, -172], [-58, -126, -144], [-82, -108, -128]],
      hosePump: [[-51, -74, -126], [-30, -106, -134], [34, -122, -134], [92, -106, -122], [140, -76, -84], [152, -42, -26], [131, -21, 0]],
      air: (_, cyl) => valleyAir([rear, front], cyl),
      jacket: [[...front.up(70, 116), 0], [...front.up(50, 104), -60], [...front.up(-50, 110), 0], [-10, 92, 20], [...rear.up(48, 110), -40], [...rear.up(52, 170), 0], [...rear.up(-40, 196), -10]],
      radiator: [[218, 278, -160], [262, 238, -166], [174, 198, -154], [262, 148, -166], [174, 102, -154]],
      pumpInlet: [[-90, -86, -118]],
      oil: [[-58, -134, 20], [-58, -100, 30], [...OIL_PUMP, 90], [-24, -86, 44], [38, -70, 66], [98, -100, 74], [50, -56, 70], [10, -6, 92], [0, 6, 0], [-30, 56, 0], [...rear.up(-50, 210), -11], [...rear.up(-42, 280), 60], [...rear.up(42, 280), -60], [...rear.up(50, 100), -11], [-20, -40, 40], [-46, -124, -20]],
      smoke: [[-818, 482, 96], [-922, 530, 106], [-1022, 610, 100], [-1102, 740, 116]],
    },
  };
}, [
  { NAME: 'rear', CYL: [0, 2], DIR: -1, basics: { TILT_DEG: -35, GROW: { x: -2, left: 4, right: 21 } }, shapes: { CHAIN_Z: 104.5, BLOCK_Y: 92, ...row([-56, 34], 82, 99) } },
  { NAME: 'front', CYL: [1, 3], DIR: 1, basics: { TILT_DEG: 55, GROW: { x: -2, left: -18, right: 32 } }, shapes: { CHAIN_Z: 115.5, ...row([-34, 56], 60, 110) } },
]);
