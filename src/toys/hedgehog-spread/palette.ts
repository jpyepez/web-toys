/**
 * The Hedgehog Spread palette: this Toy's own autumn colours, owned locally per
 * ADR-0004. Authored in OKLCH, never `hsl()`.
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
const trunkShadeBase = shade(trunkBase, { dl: shading.occlusionDl * 0.5, hueRotate: shading.occlusionHueRotate, dc: 0 });
const leafOrangeBase: Oklch = { l: 0.76, c: 0.1, h: 60 };
const leafRedBase: Oklch = { l: 0.68, c: 0.1, h: 35 };
const leafGoldBase: Oklch = { l: 0.84, c: 0.1, h: 95 };
const appleBase: Oklch = { l: 0.62, c: 0.105, h: 25 };
const appleShadeBase = shade(appleBase, { dl: shading.occlusionDl * 0.5, hueRotate: shading.occlusionHueRotate, dc: 0 });
const stemBase: Oklch = { l: 0.58, c: 0.05, h: 60 };
const appleLeafBase: Oklch = { l: 0.62, c: 0.1, h: 128 };

/**
 * The hedgehog: a warm brown at the house cast lightness and chroma. Hue 45 (the
 * browner side of 48, where this lightness and chroma leave sRGB) sits
 * between the apple's red (25) and the leaf gold (95), so it reads as brown spines
 * and not as one more leaf.
 */
const HEDGEHOG_HUE = 45;
const spinesBase: Oklch = { l: cast.lightness, c: cast.chroma, h: HEDGEHOG_HUE };
const spinesShade = shade(spinesBase, { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: shading.occlusionDc });
const spineTipBase: Oklch = { l: cast.lightness + 0.1, c: cast.chroma, h: HEDGEHOG_HUE + 5 };
/** The snout, paws and ear: a soft fawn, part of the Critter, carried by the contour. */
const snoutBase: Oklch = { l: 0.76, c: 0.05, h: 70 };
const cheekBase: Oklch = { l: 0.72, c: 0.08, h: 25 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region a hedgehog is seen against. These must clear the CAST. */
  corridor: [airBase, groundBase, groundDeepBase, litterBase] as const,
  /** Every object. These must clear the INK. */
  objects: [trunkBase, trunkShadeBase, leafOrangeBase, leafRedBase, leafGoldBase, appleBase, appleShadeBase, stemBase, appleLeafBase] as const,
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
  trunkShade: hex(trunkShadeBase),
  leafOrange: hex(leafOrangeBase),
  leafRed: hex(leafRedBase),
  leafGold: hex(leafGoldBase),
  apple: hex(appleBase),
  appleShade: hex(appleShadeBase),
  stem: hex(stemBase),
  appleLeaf: hex(appleLeafBase),

  paper: hex(housePaper),
  contour: hex(houseInk),

  spines: hex(spinesBase),
  spinesShade: hex(spinesShade),
  spineTip: hex(spineTipBase),
  snout: hex(snoutBase),
  cheek: hex(cheekBase),
  eye: hex(houseInk),
  eyeShine: hex(housePaper),
} as const;
