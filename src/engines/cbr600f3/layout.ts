import type { P2, P3 } from '../../scene/kit';
import { layout, type Basics, type Measured, type Shapes } from '../../scene/layout';
import { CBR600F3 } from './spec';

/*
 * No drawing with dimensions turned up, so positions are est. from photographs and the published bore, stroke and gears.
 * Left to right: alternator, crank between five main bearings, primary gear in the last web, cam chain, pulse rotor.
 * `F3_BASICS` and `f3Shapes` are also the start of the CBF600N, whose castings are the same.
 */
const FRONT: P2[] = [[72, 0], [84, 14], [80, 26], [-16, 81]];
const TOE: P2[] = [[40, -74], [62, -56], [72, -28], [72, 0]];
const UPPER: P2[] = [...FRONT, [-30, 64], [-52, 50], [-64, 46], [-124, 46], [-138, 55], [-192, 55], [-218, 30], [-223, 0]];
const LOWER: P2[] = [[-223, 0], [-220, -26], [-206, -70], [-168, -95], [40, -95], [62, -60], [72, -28], [72, 0]];

export const F3_BASICS: Basics = {
  TILT_DEG: 30,
  CROWN_H: 26,
  MODULE: 1.75,
  GROW: { x: -4, left: 54, right: 80 },
  SEAT_X: 14,
  VALVE_DZ: { in: 13.4, ex: 13 },
  IDLER_DEG: 125,
  MOTOR_DEG: 150,
};

export function f3Shapes({ CLUTCH_X, CYL_Z, IDLER, MOTOR, OIL_PUMP, up }: Measured): Shapes {
  // The big ends sweep 56 mm, so the walls either side of the gearbox bay open wide around the crank.
  const holes: P2[] = [[0, 58], [CLUTCH_X, 22], [CLUTCH_X - 58, 24]];
  const nose = { x: 0, y: -4, r: 53 };
  const arc = (from: number, to: number): P2[] => Array.from({ length: 17 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 16) * Math.PI) / 180;
    return [nose.x + nose.r * Math.cos(a), nose.y + nose.r * Math.sin(a)];
  });
  return {
    WEB_R: 46,
    CHAIN_Z: 159,
    INTEGRAL_PRIMARY: true,
    LEFT_DZ: -55,
    RIGHT_DZ: 80,
    CLUTCH_DZ: 19.2,
    CLUTCH_K: 0.88,
    LOBE_W: 4.8,
    JOURNALS: [[-152, -133], [-80, -62], [-9, 9], [62, 80], [133, 152]],
    MAINS: [-142, -71, 0, 71, 142].map((z) => ({ z, back: z > 100 ? -34 : -62 })),
    SADDLE_FRONT: 70,
    SHELLS: [
      { z: [-95, 103], upper: UPPER, lower: LOWER },
      { z: [-151.5, -95], upper: [...FRONT, [-30, 64], [-54, 48], [-70, 24], [-70, 0]], lower: [[-70, 0], [-68, -26], [-50, -58], [-12, -74], ...TOE] },
      { z: [103, 118], upper: [...FRONT, [-34, 70], [-62, 72]], lower: [[-62, -90], [-30, -78], ...TOE] },
      { z: [118, 174.5], upper: [...FRONT, [-30, 64]], lower: [[-20, -64], ...TOE] },
    ],
    WALLS: [
      { z: [98, 102.6], upper: UPPER, lower: LOWER, holes },
      { z: [-95, -90.4], upper: UPPER, lower: LOWER, holes },
      { z: [168, 174.5], upper: [...FRONT, [-30, 64], ...arc(125, 4.3)], lower: [[-20, -64], ...TOE, ...arc(4.3, -112)], holes: [] },
    ],
    FLANGE: {
      // Open at the right rear, where the clutch sits.
      outer: [[79, -174], [79, 158], [-76, 158], [-76, 102], [-230, 102], [-230, -102], [-66, -102], [-66, -89], [-217, -89], [-217, 89], [-60, 89], [-60, 145], [66, 145], [66, -174]],
    },
    CASE_BOLTS: [[-223, -50], [-223, 50], [-185, -96], [-110, -96], [-185, 96], [-110, 96], [73, -140], [73, -71], [73, 0], [73, 71], [73, 150], [-68, -130], [40, -152]],
    RIGHT_OUTLINE: [nose, { x: CLUTCH_X, y: 0, r: 85 }, { x: OIL_PUMP[0], y: OIL_PUMP[1], r: 30 }],
    LEFT_OUTLINE: [
      { x: 0, y: 0, r: 76 },
      { x: IDLER[0], y: IDLER[1], r: 45 },
      { x: MOTOR[0], y: MOTOR[1], r: 20 },
    ],
    RIGHT_RIM: [118, 177],
    LEFT_RIM: [-152, -133],
    RIGHT_PLATE: { z: [103, 108], front: -60 },
    LEFT_PLATE: [-139, -134],
    BLOCK_Y: 50,
    FINS: { block: 0, head: 0 },
    PAN: {
      line: [[-140, -95], [-128, -140], [10, -150], [30, -130], [36, -95]],
      y: -95,
      z: [-86, 94],
      plate: { outer: [[-154, -106], [48, -106], [48, 98], [-154, 98]], inner: [[-138, -92], [34, -92], [34, 84], [-138, 84]] },
      ribs: [-105, -70, -35, 0],
      bolts: [[-146, -90], [-100, -91], [-50, -91], [0, -91], [41, -90], [-146, 98], [-100, 99], [-50, 99], [0, 99], [41, 98]],
      drain: [0, -151, -40],
    },
    STRAINER: [-70, 6, 20],
    FILTER: [83.6, -71.6],
    GALLERY: [[-62, -84, 50], [-20, -84, 40], [30, -82, 20], [58, -66, 5]],
    COVER_BOLTS: [[-56, -118], [56, -118], [-56, 124], [56, 124]],
    HEAD_BOLTS: [-142, -71, 0, 71, 142].flatMap((z): P2[] => [[-56, z], [56, z]]),
    COILS: [{ z: -28, cyl: [0, 3] }, { z: 28, cyl: [1, 2] }],
    DOME: { hole: 76, line: [[79, 119], [83, 124], [80.5, 128], [79, 134], [75, 140], [66, 144], [54, 145], [50, 143.4], [0, 144.2]] },
    LEVER: { y: -12, z: 124 },
    MOTOR_FEET: [-25, 30],
    IDLE_KNOB_Z: -4,
    HEADER_R: 14.5,
    COLLECTOR: [-112, -174, 44],
    RADIATOR: { at: [268, 150], half: 140, inletZ: -70, outletZ: -120 },
    FAN: [247, 150],
    THERMOSTAT: [208, 272, -70],
    GEARBOX: { c: 58, z: [-90, 98] },
    REAR: { z: -115, pivot: [-288, -6], rim: 127, spokes: 3, brake: { kind: 'disc', dia: 218 } },
    PROPS: [[-288, -32, -72], [-288, -32, 72]],
    ROUTES: {
      header: CYL_Z.map((z, c): P3[] => {
        const e = up(70, 189);
        // Round the oil filter, then into a two-by-two bundle under the pan.
        const wide = [-94, -54, 54, 94][c];
        const under = [-66, -34, 36, 68][c];
        const [dy, dz] = ([[-12, -13], [12, -13], [12, 13], [-12, 13]] as P2[])[c];
        return [[e[0], e[1], z], [166, 70, z], [180, 16, (z + wide) / 2], [177, -50, wide], [160, -112, wide], [122, -154, (wide + under) / 2], [60, -172, under], [-20, -174 + dy * 0.6, 14 + dz + under * 0.35], [-104, -174 + dy, 44 + dz]];
      }),
      outlets: [{ tail: [[-112, -174, 44], [-180, -166, 80], [-270, -136, 130], [-330, -100, 150]], can: [[-330, -100, 150], [-700, 50, 198]] }],
      hoseTop: [[242, 250, -70], [238, 268, -70], [228, 278, -70]],
      hoseHead: [[138, 150, -145], [152, 164, -168], [164, 214, -172], [166, 262, -146], [176, 277, -104], [188, 278, -72]],
      hoseBottom: [[246, 54, -120], [226, 6, -134], [186, -44, -168], [110, -84, -178], [20, -100, -172], [-46, -112, -148], [-76, -98, -126]],
      hosePump: [[-50, -66, -128], [0, -90, -146], [64, -88, -136], [108, -40, -112], [126, 0, -70], [134, 16, -26], [125, 28, -2], [108, 37, 0]],
      air: (z) => [[-150, 430, z * 0.7], [-146, 372, z * 0.8], [-126, 308, z * 0.95]],
      jacket: [[...up(66, 116), 0], [...up(40, 122), -40], [...up(38, 130), -140], [...up(-40, 130), -140], [...up(-44, 140), 0], [...up(-40, 150), 142], [...up(40, 180), 142], [...up(34, 200), 0], [...up(44, 222), -120]],
      radiator: [[268, 236, 110], [268, 186, -120], [268, 136, 120], [268, 86, -120]],
      pumpInlet: [[-84, -76, -118]],
      oil: [[-70, -134, 20], [-70, -98, 20], [...OIL_PUMP, 74], [-20, -84, 40], [58, -66, 5], [128, -94, 0], [86, -64, 0], [8, -6, 0], [0, 6, 142], [-34, 60, 146], [...up(-54, 210), 146], [...up(-41, 282), 90], [...up(41, 282), -90], [...up(0, 230), -142], [...up(30, 90), -144], [-20, -40, -110], [-50, -124, -20]],
      smoke: [[-706, 52, 198], [-820, 100, 208], [-930, 190, 202], [-1030, 340, 218]],
      clutchCable: [[-66, 107, 164], [-40, 112, 178], [6, 146, 192], [50, 230, 194], [70, 330, 184]],
    },
  };
}

export const CBR600F3_LAYOUT = layout(CBR600F3, F3_BASICS, f3Shapes);
