/**
 * Where the hedgehogs lie, as pure geometry: no DOM in here.
 *
 * Each play deals its own layout: the zig-zag of slots mirrored half the time,
 * each hedgehog nudged a little and facing either way. The whole hedgehog
 * always stays inside the ground band (never on the trees or the sky, never
 * off-screen), and no two hedgehogs overlap, so one can't take another's
 * touches. That holds by construction, for every draw and every stage size:
 * the hedgehog width shrinks until the slots, nudged as far as they can go,
 * still clear each other.
 *
 * The random draw (`drawLayout`) is kept apart from the geometry
 * (`placeHedgehogs`), so a resize re-places the same hedgehogs instead of
 * dealing new ones.
 */

import { FOOT_FRACTION } from './anchors';

export type Facing = 'left' | 'right';

/** One play's random choices, independent of the stage size. */
export type LayoutDraw = {
  mirror: boolean;
  /** Per hedgehog, a nudge in [-1, 1] on each axis. */
  nudge: readonly (readonly [number, number])[];
  facing: readonly Facing[];
};

/** A hedgehog's place in px: its centre `x` from the stage's left, and its feet height above the stage's bottom. */
export type Spot = { x: number; feet: number; facing: Facing };

export type Layout = { width: number; ground: number; spots: Spot[] };

export type StageSize = { w: number; h: number };

/** The ground band's height, as a share of the stage's. */
export const GROUND_SHARE = 0.72;
/** The top of the ground band is a wavy grass edge: keep hedgehogs this share of the band below it. */
export const GRASS_EDGE_SHARE = 0.08;
/** The share of the drawing's square box below its feet (`FOOT_FRACTION` is where they stand). */
export const BELOW_FEET = 1 - FOOT_FRACTION;
/** The wanted hedgehog width: `clamp(110px, 34vw, 170px)`, before any shrink to fit. */
export const MIN_W = 110;
export const MAX_W = 170;
export const W_SHARE = 0.34;
/** How far a hedgehog may be nudged, as a share of the room its slot can move in. */
export const JITTER = 0.08;

/**
 * The slots, as shares of the room a hedgehog's centre and feet can take: a
 * zig-zag of two columns, up the ground band.
 */
const SLOTS = [
  [0.1, 0],
  [0.9, 1 / 3],
  [0.1, 2 / 3],
  [0.9, 1],
] as const;
/** Slots in one column are this share of the room apart; slots in different columns, this share across. */
const ROW_GAP = 2 / 3;
const COLUMN_GAP = 0.8;

export const HEDGEHOGS = SLOTS.length;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** One play's random choices. Randomness is injected (default `Math.random`), so a test can pin it. */
export function drawLayout(random: () => number = Math.random): LayoutDraw {
  const mirror = random() < 0.5;
  const nudge = SLOTS.map(() => [random() * 2 - 1, random() * 2 - 1] as const);
  const facing = SLOTS.map((): Facing => (random() < 0.5 ? 'left' : 'right'));
  return { mirror, nudge, facing };
}

/**
 * A hedgehog's width in px on a stage of this size: the wanted width, shrunk
 * until the slots, nudged as far as they can go, still clear each other. It
 * does not depend on the draw, so the scene can size itself from it.
 */
export function hedgehogWidth(stage: StageSize): number {
  const ground = stage.h * GROUND_SHARE;
  const edge = ground * GRASS_EDGE_SHARE;
  // Nudged as far as they can go, two slots lose 2 * JITTER of their room apart.
  const rowK = ROW_GAP - 2 * JITTER;
  const colK = COLUMN_GAP - 2 * JITTER;
  return Math.max(
    0,
    Math.min(
      clamp(stage.w * W_SHARE, MIN_W, MAX_W),
      // one column: the feet room (ground - edge - width) times rowK must clear a width
      (rowK * (ground - edge)) / (1 + rowK),
      // across: the centre room (w - width) times colK must clear a width
      (colK * stage.w) / (1 + colK),
    ),
  );
}

/** The draw placed on a stage of this size. */
export function placeHedgehogs(draw: LayoutDraw, stage: StageSize): Layout {
  const ground = stage.h * GROUND_SHARE;
  const edge = ground * GRASS_EDGE_SHARE;
  const width = hedgehogWidth(stage);
  const xRoom = Math.max(0, stage.w - width);
  const feetLo = width * BELOW_FEET;
  const feetRoom = Math.max(0, ground - edge - width);
  const spots = SLOTS.map(([sx, sy], i): Spot => {
    const [nx, ny] = draw.nudge[i];
    const fx = clamp((draw.mirror ? 1 - sx : sx) + nx * JITTER, 0, 1);
    const fy = clamp(sy + ny * JITTER, 0, 1);
    return { x: width / 2 + fx * xRoom, feet: feetLo + fy * feetRoom, facing: draw.facing[i] };
  });
  return { width, ground, spots };
}

/** A fresh layout for one play on a stage of this size. */
export function hedgehogLayout(stage: StageSize, random: () => number = Math.random): Layout {
  return placeHedgehogs(drawLayout(random), stage);
}

/** A hedgehog's square box in px from the stage's bottom-left: the drawing's full extent. */
export function boxOf(spot: Spot, width: number) {
  const bottom = spot.feet - width * BELOW_FEET;
  return { left: spot.x - width / 2, right: spot.x + width / 2, bottom, top: bottom + width };
}
