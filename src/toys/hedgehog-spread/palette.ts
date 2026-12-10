/**
 * The Hedgehog Spread palette: this Toy's own autumn colours, owned locally per
 * ADR-0004. Authored in OKLCH, never `hsl()`. Placeholder tones: a later art
 * ticket tunes them in the critter lab.
 *
 *  - CORRIDOR: the leaf-litter ground the hedgehogs sit on, and the pale
 *    autumn air behind it. One light band, told apart by hue and chroma.
 *  - OBJECT: the fallen leaves, the trunks and the apples. Held to the INK.
 *  - CAST: the hedgehogs, at the house cast lightness and chroma.
 */

import { hex, shade, type Oklch } from '../../shell/art/oklch';
import { cast, ink as houseInk, paper as housePaper, shading } from '../../shell/art/house';

const airBase: Oklch = { l: 0.92, c: 0.035, h: 80 };
const groundBase: Oklch = { l: 0.87, c: 0.055, h: 85 };
const groundDeepBase: Oklch = { l: 0.84, c: 0.065, h: 70 };
const litterBase: Oklch = { l: 0.9, c: 0.045, h: 90 };

const trunkBase: Oklch = { l: 0.66, c: 0.05, h: 60 };
const leafOrangeBase: Oklch = { l: 0.76, c: 0.1, h: 60 };
const leafRedBase: Oklch = { l: 0.68, c: 0.1, h: 35 };
const leafGoldBase: Oklch = { l: 0.84, c: 0.1, h: 95 };
const appleBase: Oklch = { l: 0.62, c: 0.105, h: 25 };
const appleShadeBase = shade(appleBase, { dl: shading.occlusionDl * 0.5, hueRotate: shading.occlusionHueRotate, dc: 0 });
const stemBase: Oklch = { l: 0.58, c: 0.05, h: 60 };
const bellyBase: Oklch = { l: 0.86, c: 0.06, h: 75 };

const HEDGEHOG_HUE = 40;
const spinesBase: Oklch = { l: cast.lightness, c: cast.chroma, h: HEDGEHOG_HUE };
const spinesShade = shade(spinesBase, { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: shading.occlusionDc });
const spineTipBase: Oklch = { l: cast.lightness + 0.1, c: cast.chroma, h: HEDGEHOG_HUE + 5 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region a hedgehog is seen against. These must clear the CAST. */
  corridor: [airBase, groundBase, groundDeepBase, litterBase] as const,
  /** Every object. These must clear the INK. */
  objects: [trunkBase, leafOrangeBase, leafRedBase, leafGoldBase, appleBase, appleShadeBase, stemBase, bellyBase] as const,
  hedgehogHue: HEDGEHOG_HUE,
  spinesBase,
  cast,
} as const;

export const palette = {
  air: hex(airBase),
  ground: hex(groundBase),
  groundDeep: hex(groundDeepBase),
  litter: hex(litterBase),

  trunk: hex(trunkBase),
  leafOrange: hex(leafOrangeBase),
  leafRed: hex(leafRedBase),
  leafGold: hex(leafGoldBase),
  apple: hex(appleBase),
  appleShade: hex(appleShadeBase),
  stem: hex(stemBase),

  paper: hex(housePaper),
  contour: hex(houseInk),

  spines: hex(spinesBase),
  spinesShade: hex(spinesShade),
  spineTip: hex(spineTipBase),
  belly: hex(bellyBase),
  eye: hex(houseInk),
  eyeShine: hex(housePaper),
} as const;
