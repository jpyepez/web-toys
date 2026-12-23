/**
 * The Wind-up Mouse palette: this Toy's own shelf colours, owned locally per
 * ADR-0004. Authored in OKLCH, never `hsl()`.
 *
 *  - CORRIDOR: the warm wall and the wood shelf board the mouse sits and
 *    scampers across. One light band, told apart by hue and chroma.
 *  - OBJECT: the shelf's front edge and bracket, and the key's shaft. Held to
 *    the INK.
 *  - CAST: the grey-blue tin mouse and its red key, at the house cast
 *    lightness and chroma.
 */

import { hex, shade, type Oklch } from '../../shell/art/oklch';
import { cast, ink as houseInk, paper as housePaper, shading } from '../../shell/art/house';

const wallBase: Oklch = { l: 0.91, c: 0.04, h: 70 };
const wallStripeBase: Oklch = { l: 0.89, c: 0.05, h: 60 };
const shelfBase: Oklch = { l: 0.84, c: 0.06, h: 65 };
const shelfGrainBase: Oklch = { l: 0.81, c: 0.07, h: 58 };

const shelfEdgeBase: Oklch = { l: 0.68, c: 0.07, h: 55 };
const shelfEdgeShadeBase = shade(shelfEdgeBase, { dl: shading.occlusionDl * 0.5, hueRotate: shading.occlusionHueRotate, dc: 0 });
const bracketBase: Oklch = { l: 0.62, c: 0.05, h: 60 };
const keyShaftBase: Oklch = { l: 0.7, c: 0.06, h: 60 };

/** The tin: a grey-blue at the house cast lightness and chroma. */
const TIN_HUE = 260;
const tinBase: Oklch = { l: cast.lightness, c: cast.chroma, h: TIN_HUE };
const tinShadeBase = shade(tinBase, { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: shading.occlusionDc });
/** The key: red, at the cast's lightness and chroma, so it is the brightest thing to grab. */
const keyBase: Oklch = { l: cast.lightness, c: cast.chroma * 0.95, h: 27 };
const earBase: Oklch = { l: 0.74, c: 0.07, h: 20 };
const cheekBase: Oklch = { l: 0.72, c: 0.08, h: 25 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region the mouse is seen against. These must clear the CAST. */
  corridor: [wallBase, wallStripeBase, shelfBase, shelfGrainBase] as const,
  /** Every object. These must clear the INK. */
  objects: [shelfEdgeBase, shelfEdgeShadeBase, bracketBase, keyShaftBase] as const,
  tinBase,
  keyBase,
  cast,
} as const;

export const palette = {
  wall: hex(wallBase),
  wallStripe: hex(wallStripeBase),
  shelf: hex(shelfBase),
  shelfGrain: hex(shelfGrainBase),

  shelfEdge: hex(shelfEdgeBase),
  shelfEdgeShade: hex(shelfEdgeShadeBase),
  bracket: hex(bracketBase),
  keyShaft: hex(keyShaftBase),

  paper: hex(housePaper),
  contour: hex(houseInk),

  tin: hex(tinBase),
  tinShade: hex(tinShadeBase),
  key: hex(keyBase),
  ear: hex(earBase),
  cheek: hex(cheekBase),
  eye: hex(houseInk),
  eyeShine: hex(housePaper),
} as const;
