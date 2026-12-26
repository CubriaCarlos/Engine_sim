import type { P2, P3 } from '../../scene/kit';
import { layout, type Shapes } from '../../scene/layout';
import { PS125I } from './spec';

/*
 * No drawing with dimensions turned up, so positions are est. from photographs and the published bore, stroke, gears,
 * belt width and clutch size. Left to right: belt drive, cam chain, crank between two ball bearings, starter, alternator.
 */

/** Rear pulley shaft and the two shafts of the final reduction behind it. */
export const PULLEY: P2 = [-250, 8];
export const COUNTER: P2 = [-305, -12];
export const AXLE: P2 = [-362, 3];

/** Block and head measurements the drawings in `parts.ts` need, and nothing for the ones they replace. */
type Own = Pick<Shapes, 'WEB_R' | 'CHAIN_Z' | 'PRESSED_CRANK' | 'BLOCK_Y' | 'IDLE_KNOB_Z' | 'HEADER_R' | 'TAIL_R' | 'RADIATOR' | 'FAN' | 'THERMOSTAT' | 'REAR' | 'PROPS' | 'ROUTES'>;

export const PS125I_LAYOUT = layout(PS125I, {
  TILT_DEG: 80,
  CROWN_H: 22,
  MODULE: 2,
  GROW: { x: -26, left: -36, right: -58 },
  SEAT_X: 13,
  VALVE_DZ: { in: 0, ex: 0 },
  IDLER_DEG: 118,
  MOTOR_DEG: 175,
  PUMP_AT: [-8, -50],
  CARB_AXIS: 0.6,
  BOOT: 8,
  CARB_K: 0.72,
}, ({ OIL_PUMP, up }) => {
  const own: Own = {
    WEB_R: 44,
    CHAIN_Z: -47,
    PRESSED_CRANK: true,
    BLOCK_Y: 62,
    IDLE_KNOB_Z: 14,
    HEADER_R: 13,
    TAIL_R: 15,
    RADIATOR: { at: [396, 66], half: 88, inletZ: 66, outletZ: 82, k: 0.7 },
    FAN: [381, 62],
    THERMOSTAT: [242, 66, 74],
    REAR: { z: 26, pivot: [44, -92], rim: 89, spokes: 5, brake: { kind: 'drum', dia: 130 } },
    PROPS: [[-290, -66, -84]],
    ROUTES: {
      header: [[[...up(45, 191), 0], [172, -56, 4], [146, -96, 18], [60, -112, 48], [-60, -112, 82], [-140, -104, 116]]],
      outlets: [{ tail: [[-140, -104, 116], [-160, -101, 130], [-184, -95, 144]] as P3[], can: [[-184, -95, 144], [-520, 6, 168]] as P3[] }],
      hoseTop: [[380, 137, 46], [352, 140, 48], [308, 104, 66], [264, 72, 74]],
      hoseHead: [[...up(-44, 204), 28], [204, 88, 48], [211, 82, 66], [221, 72, 74]],
      hoseBottom: [[386, 0, 57], [350, -30, 74], [240, -62, 116], [120, -46, 136], [44, -14, 128]],
      hosePump: [[12, 34, 124], [30, 56, 118], [76, 58, 96], [104, 36, 70], [106, 18, 48]],
      air: (z) => [[-296, 236, -84], [-262, 214, -84], [-200, 172, -84], [-112, 176, -84], [-52, 196, -66], [24, 200, -30], [84, 178, -6], [...up(-46 - 106 * Math.cos(0.6), 208 - 106 * Math.sin(0.6)), z]],
      jacket: [[106, 18, 36], [112, 48, 0], [134, 4, -30], [160, 46, 0], [172, 0, 28], [...up(-40, 204), 26]],
      radiator: [[396, 130, 40], [396, 100, -50], [396, 66, 50], [396, 34, -50], [392, 4, 50]],
      pumpInlet: [[26, -8, 124]],
      oil: [[-10, -84, 14], [-10, -70, 30], [...OIL_PUMP, 40], [-4, -10, 44], [0, 0, 20], [18, 22, 0], [52, 40, 34], [...up(-34, 196), 34], [...up(-20, 262), 24], [...up(0, 240), 0], [...up(18, 262), -20], [...up(30, 200), -46], [60, -20, -48], [20, -58, -30]],
      smoke: [[-528, 8, 168], [-640, 40, 176], [-750, 120, 170], [-840, 250, 182]],
    },
  };
  return own as Shapes;
});
