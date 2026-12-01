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
  [0.22, 0.24],
  [0.76, 0.34],
  [0.26, 0.5],
  [0.72, 0.61],
];

/** The seal's rendered width in px — the scene's unit. */
export const sealPx = (stageW: number) => Math.min(130, Math.max(84, stageW * 0.26));
/** A fish's rendered width in px: big enough to aim a line at, about 3/4 of the seal. */
export const fishPx = (stageW: number) => Math.min(92, Math.max(64, stageW * 0.19));
/** The stage's width for a viewport `w` px wide. */
export const stageWidth = (w: number) => Math.min(w, STAGE_MAX_WIDTH_PX);

/**
 * How far one play's fish may stray from `FISH_AT`, as fractions of the stage. Small, so
 * the spread across the sea and the distance from every edge stay what was tuned on a
 * phone (issue 79); big enough that no two plays put the fish in the same places.
 */
export const FISH_JITTER = { x: 0.05, y: 0.025 } as const;

/** One play's fish: where each sits, which way it faces (-1 left, as drawn; 1 right), and
 * which of the palette's fish colours it wears. */
export type FishLayout = {
  at: ReadonlyArray<readonly [number, number]>;
  facing: ReadonlyArray<1 | -1>;
  colour: readonly number[];
};

/** The tuned layout itself, every fish facing left: what the Card and the lab show. */
export const BASE_FISH_LAYOUT: FishLayout = { at: FISH_AT, facing: FISH_AT.map(() => -1 as const), colour: FISH_AT.map((_, i) => i) };

/**
 * A fresh layout for one play, so "Play again" never deals the same sea twice: the tuned
 * layout, mirrored left to right half the time, each fish nudged by up to `FISH_JITTER`,
 * facing either way, with the colours shuffled across the places.
 *
 * Randomness is injected (default `Math.random`, as Muddy Puddle's `shuffle` does), so a
 * test can pin it and the scene checks can run over many seeded layouts.
 */
export function fishLayout(random: () => number = Math.random): FishLayout {
  const mirror = random() < 0.5;
  const nudge = (amount: number) => (random() - 0.5) * 2 * amount;
  const at = FISH_AT.map(([x, y]) => [(mirror ? 1 - x : x) + nudge(FISH_JITTER.x), y + nudge(FISH_JITTER.y)] as const);
  const facing = FISH_AT.map(() => (random() < 0.5 ? 1 : -1) as 1 | -1);
  const colour = FISH_AT.map((_, i) => i);
  for (let i = colour.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [colour[i], colour[j]] = [colour[j], colour[i]];
  }
  return { at, facing, colour };
}
