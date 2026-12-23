/**
 * The Wind-up Mouse palette: this Toy's own nursery-shelf colours, owned locally
 * per ADR-0004. Authored in OKLCH, never `hsl()`.
 *
 *  - CORRIDOR: the wall with its light and paper print, the curtain, the wood and
 *    the cloth on it: everything the mouse is seen against as it scampers. One light band, told
 *    apart by hue and chroma.
 *  - OBJECT: the bunting, the curtain's tie, and the mouse's contact shadow. Held to the INK.
 *  - CAST: the grey-blue tin and the red key, at the house cast lightness. The key
 *    sits on a pale painted saddle, so it is the strongest contrast in the picture
 *    at every angle it turns through.
 */

import { hex, shade, type Oklch } from '../../shell/art/oklch';
import { cast, ink as houseInk, paper as housePaper, shading } from '../../shell/art/house';

const wallBase: Oklch = { l: 0.89, c: 0.045, h: 75 };
const wallLightBase: Oklch = { l: 0.925, c: 0.05, h: 90 };
const wallPrintBase: Oklch = { l: 0.855, c: 0.055, h: 60 };
const woodBase: Oklch = { l: 0.835, c: 0.075, h: 62 };
const woodGrainBase: Oklch = { l: 0.8, c: 0.08, h: 56 };
const clothBase: Oklch = { l: 0.88, c: 0.045, h: 15 };
/** Corridor, not object: on a phone the mouse runs right across the curtain. */
const curtainBase: Oklch = { l: 0.85, c: 0.06, h: 165 };
const curtainShadeBase: Oklch = { l: 0.8, c: 0.065, h: 180 };

const woodShadeBase: Oklch = { l: 0.72, c: 0.075, h: 50 };
const ropeBase: Oklch = { l: 0.66, c: 0.06, h: 60 };
const flagRoseBase: Oklch = { l: 0.76, c: 0.09, h: 15 };
const flagGoldBase: Oklch = { l: 0.82, c: 0.095, h: 85 };
const flagGreenBase: Oklch = { l: 0.76, c: 0.075, h: 165 };

/** The tin: a grey-blue at the house cast lightness and chroma. */
const TIN_HUE = 260;
const tinBase: Oklch = { l: cast.lightness, c: cast.chroma, h: TIN_HUE };
/** Its shade turns only a little: the house's full rotation takes this blue to purple. */
const tinShadeBase = shade(tinBase, { dl: shading.occlusionDl * 0.75, hueRotate: 4, dc: 0 });
/** The key: red at the cast's lightness, with more chroma than the tin, so it is the thing to grab. */
const keyBase: Oklch = { l: cast.lightness, c: 0.18, h: 27 };
const saddleBase: Oklch = { l: 0.9, c: 0.05, h: 88 };
const earBase: Oklch = { l: 0.76, c: 0.08, h: 15 };
const cheekBase: Oklch = { l: 0.7, c: 0.11, h: 18 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region the mouse is seen against. These must clear the CAST. */
  corridor: [wallBase, wallLightBase, wallPrintBase, woodBase, woodGrainBase, clothBase, curtainBase, curtainShadeBase] as const,
  /** Every object. These must clear the INK. */
  objects: [woodShadeBase, ropeBase, flagRoseBase, flagGoldBase, flagGreenBase] as const,
  tinBase,
  keyBase,
  saddleBase,
  cast,
} as const;

/** Every token the scene paints with, for the test that none escapes the colour rules. */
export const scenePalette = {
  wall: hex(wallBase),
  wallLight: hex(wallLightBase),
  wallPrint: hex(wallPrintBase),
  wood: hex(woodBase),
  woodGrain: hex(woodGrainBase),
  cloth: hex(clothBase),
  woodShade: hex(woodShadeBase),
  curtain: hex(curtainBase),
  curtainShade: hex(curtainShadeBase),
  rope: hex(ropeBase),
  flagRose: hex(flagRoseBase),
  flagGold: hex(flagGoldBase),
  flagGreen: hex(flagGreenBase),
} as const;

export const palette = {
  ...scenePalette,
  paper: hex(housePaper),
  contour: hex(houseInk),

  tin: hex(tinBase),
  tinShade: hex(tinShadeBase),
  saddle: hex(saddleBase),
  key: hex(keyBase),
  ear: hex(earBase),
  cheek: hex(cheekBase),
  eye: hex(houseInk),
  eyeShine: hex(housePaper),
} as const;
