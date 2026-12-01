/**
 * Where things are in Seal Trace, and how big they are. A plain module (no React), so the
 * Toy, the scene generator (`sea-scene.ts`) and the critter lab all read the same numbers:
 * a floe judged in the lab is the floe the seal rests on.
 *
 * Positions are fractions of the STAGE, the centred column at most `STAGE_MAX_WIDTH_PX`
 * wide that the child draws in; sizes are px, from the stage width.
 */

export const STAGE_MAX_WIDTH_PX = 520;
export const FISH_COUNT = 4;
/** Where the seal rests: on the ice shelf, as a fraction of the stage. */
export const SEAL_HOME = { x: 0.5, y: 0.86 };
/** The fish, as fractions of the stage. */
export const FISH_AT: ReadonlyArray<readonly [number, number]> = [
  [0.22, 0.28],
  [0.76, 0.36],
  [0.28, 0.58],
  [0.74, 0.66],
];

/** The seal's rendered width in px — the scene's unit. */
export const sealPx = (stageW: number) => Math.min(130, Math.max(84, stageW * 0.26));
/** A fish's rendered width in px. */
export const fishPx = (stageW: number) => Math.min(76, Math.max(54, stageW * 0.15));
/** The stage's width for a viewport `w` px wide. */
export const stageWidth = (w: number) => Math.min(w, STAGE_MAX_WIDTH_PX);
