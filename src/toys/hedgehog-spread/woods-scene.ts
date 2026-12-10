/**
 * The woods — the scene generator for Hedgehog Spread, seen from the side.
 *
 * ONE GENERATOR, READ BY THE TOY, THE CARD AND THE LAB. `buildWoods` takes the
 * size of the Toy's root and returns every plate behind the hedgehogs; the
 * lab's frame view and the Card call the very same function, so a scene judged
 * there is the scene the Toy draws.
 *
 * WHERE THE CAMERA IS. Low in an autumn wood, looking across the leaf-strewn
 * floor. The floor fills the lower `GROUND_SHARE` of the frame (the hedgehogs
 * lie on it, further back the higher they are); its far edge is a soft rim of
 * leaf litter, and the trunks rise from behind that rim and run off the top.
 * There is no canopy, no sky band and no horizon: air, trunks, floor.
 *
 * Sorted by shape class, with a HEDGEHOG as the unit:
 *
 *   | class              | shape                                        | rival? |
 *   | floor              | cropped by the bottom and both sides          | no     |
 *   | floor rim          | small lobes (< 1/8) along the floor's far edge | no     |
 *   | trunk              | elongated, cropped by the top edge            | no     |
 *   | deep patch, drift  | >= 2.5 hedgehogs, cropped by a frame edge     | no     |
 *   | bark mark          | open, short, under 1/8 thick                  | no     |
 *   | fallen leaf        | under 1/8, part of a counted scatter          | no     |
 *   | a pinecone, an acorn, a mushroom, a log, a bush | convex, closed, hedgehog-sized | YES — not drawn |
 *
 * A curled hedgehog is a round brown ball, so a round brown thing on the floor
 * is exactly the rival this Toy has to avoid: nothing on the floor is bigger
 * than a leaf.
 *
 * THE FLOOR AND THE HEDGEHOGS. The layout (`layout.ts`) keeps every hedgehog's
 * box at least `GRASS_EDGE_SHARE` of the ground band below the band's top. The
 * drawn rim never comes lower than that, so no hedgehog is ever drawn up
 * against the trunks (asserted in `woods-art.test.ts` over many layouts).
 *
 * FRAME SPACE. Authored in a `0..100` x `0..h` box whose aspect matches the
 * root, so nothing is stretched. Every SIZE is a multiple of `hw`, a hedgehog's
 * width in frame units (the same `hedgehogWidth` the layout places them at);
 * only POSITIONS are frame fractions. A wide screen gets more trunks sideways,
 * never the same trunks enlarged.
 */

import { closedPath, grownContour, lobedEdge, lobedLoop, quadPts, taperedOutline, type Pt } from '../../shell/art/geometry';
import { line as houseLine } from '../../shell/art/house';
import { jitter, jitteredGrid, stream } from '../../shell/art/rng';
import { GRASS_EDGE_SHARE, GROUND_SHARE, hedgehogWidth } from './layout';

/** The box the scene is composed into. `w` is always 100; `h` follows the aspect. */
export type Frame = { w: number; h: number };

/** Scenery contour as a fraction of the CAST's, in rendered size. A rule, not a knob. */
export const SCENERY_CONTOUR_RATIO = 0.5;
/** A mark (leaf, bark, rim lobe) may be at most this big, in hedgehogs. */
export const MARK_MAX = 1 / 8;
/** A closed mass must be at least this wide, in hedgehogs, to be scenery and not a rival. */
export const MASS_MIN = 2.5;

/** Every taste decision in the woods, tuned in the lab's frame view. */
export type WoodsConfig = {
  /** How far above the ground band's top the rim may rise, in hedgehogs. */
  rimRise: number;
  /** The rim's lobe radius, in hedgehogs. Under 1/16, so a lobe is a mark. */
  rimLobe: number;
  /** Trunk spacing, in hedgehogs: a wide frame gets more trunks. */
  trunkGap: number;
  /** A trunk's width at the floor, in hedgehogs. */
  trunkWidth: number;
  /** How much trunk widths vary, 0–1. */
  trunkVary: number;
  /** How far a trunk sinks behind the floor's rim, in hedgehogs. */
  trunkSink: number;
  /** The height of the shaded band at a trunk's foot, in hedgehogs. */
  trunkShade: number;
  /** Bark marks per trunk. */
  bark: number;
  /** A deep patch's half-width, in hedgehogs. */
  patchR: number;
  /** A fallen leaf's length, in hedgehogs. */
  leafSize: number;
  /** Spacing of the leaf scatter's grid, in hedgehogs. */
  leafSpacing: number;
  /** The share of grid cells near the bottom that get a leaf; fewer further back. */
  leafKeep: number;
};

export const WOODS_DEFAULTS: WoodsConfig = {
  rimRise: 0.12,
  rimLobe: 0.05,
  trunkGap: 1.9,
  trunkWidth: 0.42,
  trunkVary: 0.35,
  trunkSink: 0.3,
  trunkShade: 0.14,
  bark: 3,
  patchR: 1.7,
  leafSize: 0.1,
  leafSpacing: 0.3,
  leafKeep: 0.75,
};

export type Tone = 'orange' | 'red' | 'gold';
export type Trunk = { d: string; ink: string; shade: string; bark: string[]; pts: Pt[]; width: number };
export type Leaf = { d: string; tone: Tone; len: number };
export type Patch = { d: string; pts: Pt[] };
export type WoodsArt = {
  frame: Frame;
  /** A hedgehog's width, in frame units: the unit of every size. */
  hw: number;
  /** The ground band's top, in frame units from the top (the layout's line). */
  groundTop: number;
  /** The lowest the drawn rim may come: the top of the room hedgehog boxes may use. */
  rimFloor: number;
  /** The floor's far edge, left to right, for the checks. */
  rim: Pt[];
  floor: string;
  floorInk: string;
  trunks: Trunk[];
  deep: Patch[];
  drift: Patch[];
  leaves: Leaf[];
};

/** The scenery contour, in frame units, for a hedgehog `hw` wide. */
export const sceneryContour = (hw: number) => (houseLine.contour / 100) * hw * SCENERY_CONTOUR_RATIO;

/** The root size, in the units the generator works in. */
export function woodsGeometry(wPx: number, hPx: number) {
  const k = 100 / wPx;
  const frame: Frame = { w: 100, h: hPx * k };
  const hw = hedgehogWidth({ w: wPx, h: hPx }) * k;
  const ground = frame.h * GROUND_SHARE;
  const groundTop = frame.h - ground;
  return { frame, hw, groundTop, rimFloor: groundTop + ground * GRASS_EDGE_SHARE };
}

/** A pointed oval leaf: centre, length, angle. */
function leafPath(x: number, y: number, len: number, a: number): string {
  const dx = (Math.cos(a) * len) / 2;
  const dy = (Math.sin(a) * len) / 2;
  const wx = -Math.sin(a) * len * 0.42;
  const wy = Math.cos(a) * len * 0.42;
  const f = (v: number) => v.toFixed(2);
  return `M${f(x - dx)} ${f(y - dy)}Q${f(x + wx)} ${f(y + wy)} ${f(x + dx)} ${f(y + dy)}Q${f(x - wx)} ${f(y - wy)} ${f(x - dx)} ${f(y - dy)}Z`;
}

export function buildWoods(cfg: WoodsConfig, wPx: number, hPx: number, seed: number): WoodsArt {
  const { frame, hw, groundTop, rimFloor } = woodsGeometry(wPx, hPx);
  const ink = sceneryContour(hw);
  const out = hw; // how far past the frame an outside corner goes

  // The floor's far edge: small lobes rising from a baseline that wanders between
  // `rimRise` above the band's top and a little short of `rimFloor`, so the rim never
  // reaches down to a hedgehog.
  const lobe = Math.min(cfg.rimLobe, MARK_MAX / 2) * hw;
  const rise = cfg.rimRise * hw;
  const low = groundTop + (rimFloor - groundTop) * 0.5;
  const wander = stream(seed, 'rim-wander');
  const phase = wander() * Math.PI * 2;
  const baseline = (t: number) => {
    const s = 0.5 + 0.5 * Math.sin(t * Math.PI * (100 / hw) * 0.35 + phase) * Math.cos(t * 2.3 + phase);
    return low - s * (low - groundTop + rise);
  };
  const rim = lobedEdge(-out, 100 + out, baseline, lobe, 0.5, stream(seed, 'rim'), -1);
  const floorPoly: Pt[] = [...rim, [100 + out, frame.h + out], [-out, frame.h + out]];
  const rimAt = (x: number) => rim.reduce((best, p) => (Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best))[1];

  // Trunks: rising from behind the rim and off the top. Counts follow the frame,
  // sizes follow the hedgehog.
  const n = Math.max(2, Math.round(100 / hw / cfg.trunkGap));
  const tr = stream(seed, 'trunks');
  const trunks: Trunk[] = Array.from({ length: n }, (_, i) => {
    const cx = ((i + 0.5 + jitter(tr, 0.28)) / n) * 100;
    const width = cfg.trunkWidth * hw * (1 + jitter(tr, cfg.trunkVary / 2));
    const lean = jitter(tr, 0.12) * hw;
    const base = rimAt(cx) + cfg.trunkSink * hw;
    const top = -out;
    const steps = 10;
    const side = (dir: -1 | 1): Pt[] =>
      Array.from({ length: steps + 1 }, (_, s) => {
        const t = s / steps; // 0 at the top, 1 at the base
        const y = top + (base - top) * t;
        // a little narrower up the trunk, flaring into roots over the last stretch
        const flare = 1 + Math.pow(Math.max(0, (t - 0.82) / 0.18), 2) * 0.35;
        const half = (width / 2) * (0.86 + 0.14 * t) * flare;
        return [cx + lean * (1 - t) + dir * half, y] as Pt;
      });
    const left = side(-1);
    const right = side(1);
    const pts: Pt[] = [...left, ...[...right].reverse()];
    // The shaded foot: where the trunk goes behind the floor, light from above is
    // blocked. A band across the trunk, following its own sides.
    const shadeTop = rimAt(cx) - cfg.trunkShade * hw;
    const xAt = (edge: Pt[], y: number) => {
      const t = (y - top) / (base - top);
      const j = Math.min(steps - 1, Math.max(0, Math.floor(t * steps)));
      const u = t * steps - j;
      return edge[j][0] + (edge[j + 1][0] - edge[j][0]) * u;
    };
    const shadeYs = [0, 0.5, 1].map((u) => shadeTop + (base - shadeTop) * u);
    const shade = closedPath([
      ...shadeYs.map((y) => [xAt(left, y), y] as Pt),
      ...[...shadeYs].reverse().map((y) => [xAt(right, y), y] as Pt),
    ]);
    const bark = Array.from({ length: cfg.bark }, () => {
      const y0 = top + out + tr() * (shadeTop - top - out - 0.4 * hw);
      const y1 = y0 + (0.25 + tr() * 0.25) * hw;
      const x = cx + lean * (1 - (y0 - top) / (base - top)) + jitter(tr, width * 0.25);
      return taperedOutline(quadPts([x, y0], [x + jitter(tr, width * 0.08), (y0 + y1) / 2], [x, y1], 6), Math.min(width * 0.12, MARK_MAX * hw * 0.5));
    });
    return {
      d: closedPath(pts),
      ink: grownContour(pts, ink, houseLine.taper, houseLine.wobble, stream(seed, `trunk-ink-${i}`)),
      shade,
      bark,
      pts,
      width,
    };
  });

  // Deep patches: two big masses of darker litter, each cropped by a side edge,
  // at different heights so the floor is never a stack of stripes.
  const patchLobe = lobe * 1.4;
  const ground = frame.h - groundTop;
  const pr = Math.max(cfg.patchR * hw, (MASS_MIN / 2) * hw);
  const deep: Patch[] = [
    lobedLoop(-pr * 0.25, groundTop + ground * 0.42, pr, Math.max(ground * 0.16, hw * 0.5), patchLobe, 0.5, stream(seed, 'deep-a'), 96),
    lobedLoop(100 + pr * 0.3, groundTop + ground * 0.74, pr, Math.max(ground * 0.14, hw * 0.45), patchLobe, 0.5, stream(seed, 'deep-b'), 96),
  ];
  // The drift: paler leaves heaped along the bottom, cropped by it.
  const drift: Patch[] = [lobedLoop(58, frame.h + hw * 0.15, pr * 1.3, Math.max(hw * 0.55, ground * 0.1), patchLobe, 0.5, stream(seed, 'drift'), 96)];

  // Fallen leaves: a jittered grid over the floor, thicker towards the front.
  const lr = stream(seed, 'leaves');
  const cell = cfg.leafSpacing * hw;
  const top = rimFloor;
  const cols = Math.max(1, Math.round(100 / cell));
  const rows = Math.max(1, Math.round((frame.h - top) / cell));
  const tones: Tone[] = ['orange', 'red', 'gold', 'orange'];
  const leaves: Leaf[] = [];
  for (const [gx, gy] of jitteredGrid(cols, rows, 100, frame.h - top, 0.9, lr)) {
    const depth = gy / (frame.h - top);
    const keep = lr() < cfg.leafKeep * (0.35 + 0.65 * depth);
    const len = Math.min(MARK_MAX, cfg.leafSize * (0.8 + lr() * 0.4)) * hw;
    const a = lr() * Math.PI;
    const tone = tones[Math.floor(lr() * tones.length)];
    if (keep) leaves.push({ d: leafPath(gx, top + gy, len, a), tone, len });
  }

  return {
    frame,
    hw,
    groundTop,
    rimFloor,
    rim,
    floor: closedPath(floorPoly),
    floorInk: grownContour(floorPoly, ink, houseLine.taper, houseLine.wobble, stream(seed, 'floor-ink')),
    trunks,
    deep,
    drift,
    leaves,
  };
}

/** The woods' own shape rules. Empty when the scene is legal. */
export function check(art: WoodsArt): string[] {
  const out: string[] = [];
  const { hw, frame, rimFloor } = art;
  for (const [x, y] of art.rim) {
    if (x >= 0 && x <= 100 && y > rimFloor) {
      out.push('the floor rim comes down into the hedgehogs’ room');
      break;
    }
  }
  for (const t of art.trunks) {
    if (Math.min(...t.pts.map((p) => p[1])) >= 0) out.push('a trunk stops inside the frame: crop it by the top');
    if (t.width > MARK_MAX * hw && t.width > 0.8 * hw) out.push(`a trunk is ${(t.width / hw).toFixed(2)} hedgehogs wide: a wall`);
  }
  for (const p of [...art.deep, ...art.drift]) {
    const xs = p.pts.map((q) => q[0]);
    const ys = p.pts.map((q) => q[1]);
    if (Math.max(...xs) - Math.min(...xs) < MASS_MIN * hw) out.push(`a patch is under ${MASS_MIN} hedgehogs across`);
    const cropped = Math.min(...xs) < 0 || Math.max(...xs) > 100 || Math.max(...ys) > frame.h;
    if (!cropped) out.push('a patch stops inside the frame: a sticker');
  }
  for (const l of art.leaves) if (l.len > MARK_MAX * hw + 1e-9) out.push(`a leaf is ${(l.len / hw).toFixed(2)} hedgehogs, over 1/8`);
  return [...new Set(out)];
}
