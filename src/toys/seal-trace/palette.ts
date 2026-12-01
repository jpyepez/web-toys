/**
 * The Seal Trace palette — this Toy's own icy sea and cast colours, owned
 * locally per ADR-0004. Authored in OKLCH and derived, never `hsl()`.
 *
 * Placeholder art: a cool, light sea (cold is hue and low chroma, not depth),
 * an ice floe the seal rests on, a warm-grey seal and four fish. The sea and the
 * floe are CORRIDOR class: the seal swims across both, so they sit in one light
 * band, clear of the cast. A real art pass comes later (the critter lab).
 */

import { hex, shade, type Oklch } from '../../shell/art/oklch';
import { cast, ink as houseInk, paper as housePaper, shading } from '../../shell/art/house';

const waterBase: Oklch = { l: 0.88, c: 0.06, h: 222 };
const waterDeepBase: Oklch = { l: 0.835, c: 0.068, h: 230 };
const waterLightBase: Oklch = { l: 0.92, c: 0.035, h: 215 };
const iceBase: Oklch = { l: 0.925, c: 0.022, h: 225 };
const iceFaceBase = shade(iceBase, { dl: 0.09, hueRotate: shading.occlusionHueRotate * 1.4, dc: 0.03 });

/** The seal: a warm grey, at the house cast lightness and a quiet chroma. */
const sealBody: Oklch = { l: cast.lightness, c: 0.045, h: 60 };
const sealShade = shade(sealBody, { dl: shading.occlusionDl, hueRotate: shading.occlusionHueRotate, dc: 0 });
const sealBellyBase: Oklch = { l: 0.84, c: 0.03, h: 70 };
const cheekBase: Oklch = { l: 0.8, c: 0.07, h: 15 };

/** The fish: orange and coral, at the house cast lightness and chroma. */
const FISH_HUES = [45, 20, 80, 350] as const;
const fishBody = (h: number): Oklch => ({ l: cast.lightness, c: cast.chroma, h });
const fishBelly: Oklch = { l: 0.86, c: 0.06, h: 80 };

export const source = {
  paper: housePaper,
  ink: houseInk,
  /** Every region the seal swims or rests on. These must clear the CAST. */
  corridor: [waterBase, waterDeepBase, waterLightBase, iceBase, iceFaceBase] as const,
  /** Every object. These must clear the INK. */
  objects: [sealBellyBase, cheekBase, fishBelly] as const,
  sealBody,
  fishHues: FISH_HUES,
  cast,
} as const;

export const palette = {
  water: hex(waterBase),
  waterDeep: hex(waterDeepBase),
  waterLight: hex(waterLightBase),
  ice: hex(iceBase),
  iceFace: hex(iceFaceBase),

  paper: hex(housePaper),
  contour: hex(houseInk),

  sealBody: hex(sealBody),
  sealShade: hex(sealShade),
  sealBelly: hex(sealBellyBase),
  sealCheek: hex(cheekBase),
  sealEye: hex(houseInk),
  sealEyeShine: hex(housePaper),

  fishBelly: hex(fishBelly),
  fish: FISH_HUES.map((h) => hex(fishBody(h))),
} as const;
