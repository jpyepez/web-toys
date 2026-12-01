/**
 * The Seal Trace palette — this Toy's own polar sea and cast colours, owned locally
 * per ADR-0004. Authored in OKLCH and derived, never `hsl()`.
 *
 * A cold evening sea seen from above: periwinkle water (hue 245, apart from Penguin
 * Slide's teal and Pond Leap's cyan, so the three water Toys don't read as one place),
 * a pale ice shelf the seal rests on, and turquoise where the ice runs on under the
 * surface. Cold is hue and low chroma, never darkness: the whole scene sits in one
 * light band so the cast is the only dark thing on screen.
 *
 * CLASSES (the `critter-art` skill): the seal swims across the water and rests on the
 * ice, and a line may be drawn over any of it, so water, deep water, the submerged
 * ledge, the ice and the ice's shaded rim are all CORRIDOR. The seal's belly and muzzle,
 * the cheek and the fish bellies are OBJECTS: small light areas inside a Critter's
 * contour, held to the ink.
 */

import { hex, shade, type Oklch } from '../../shell/art/oklch';
import { cast, ink as houseInk, paper as housePaper, shading } from '../../shell/art/house';

const waterBase: Oklch = { l: 0.875, c: 0.055, h: 245 };
const waterDeepBase: Oklch = { l: 0.84, c: 0.062, h: 255 };
/** The ice running on under the surface, and the light ripples: turquoise, the sea's light. */
const ledgeBase: Oklch = { l: 0.905, c: 0.045, h: 222 };
const iceBase: Oklch = { l: 0.925, c: 0.018, h: 240 };
/** The ice shelf's rim and cracks: `shade()` of the ice, never a picked grey. */
const iceShadeBase = shade(iceBase, { dl: 0.06, hueRotate: shading.occlusionHueRotate * 0.85, dc: 0.02 });

/**
 * The seal: rust brown at the house cast lightness and chroma. Hue 40 is the warmest
 * brown in gamut at L 0.5, C 0.135 (50–125 fall outside sRGB there).
 */
const sealBody: Oklch = { l: cast.lightness, c: cast.chroma, h: 40 };
const sealShade = shade(sealBody, { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: shading.occlusionDc });
const sealBellyBase: Oklch = { l: 0.84, c: 0.035, h: 65 };
const cheekBase: Oklch = { l: 0.76, c: 0.085, h: 18 };

/**
 * The fish: rose, green, purple and coral at the house cast lightness and chroma —
 * spread round the in-gamut wheel and away from the seal's brown and the water's blue.
 */
const FISH_HUES = [355, 140, 295, 20] as const;
const fishBody = (h: number): Oklch => ({ l: cast.lightness, c: cast.chroma, h });
const fishShade = (h: number) => shade(fishBody(h), { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: shading.occlusionDc });
const fishBellyBase: Oklch = { l: 0.86, c: 0.05, h: 85 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region the seal swims or rests on. These must clear the CAST. */
  corridor: [waterBase, waterDeepBase, ledgeBase, iceBase, iceShadeBase] as const,
  /** Every object. These must clear the INK. */
  objects: [sealBellyBase, cheekBase, fishBellyBase] as const,
  sealBody,
  fishHues: FISH_HUES,
  cast,
} as const;

export const palette = {
  water: hex(waterBase),
  waterDeep: hex(waterDeepBase),
  ledge: hex(ledgeBase),
  ice: hex(iceBase),
  iceShade: hex(iceShadeBase),

  paper: hex(housePaper),
  contour: hex(houseInk),

  sealBody: hex(sealBody),
  sealShade: hex(sealShade),
  sealBelly: hex(sealBellyBase),
  sealCheek: hex(cheekBase),
  sealEye: hex(houseInk),
  sealEyeShine: hex(housePaper),

  fishBelly: hex(fishBellyBase),
  fish: FISH_HUES.map((h) => hex(fishBody(h))),
  fishShade: FISH_HUES.map((h) => hex(fishShade(h))),
} as const;
