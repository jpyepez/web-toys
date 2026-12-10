/** Idle delay before the ghost-finger Spread demo appears (ms). Hedgehog Spread's own copy. */
export const IDLE_DEMO_DELAY_MS = 2500;
/** One ghost Spread: two fingertips press on a hedgehog, spread apart, lift off (ms). */
export const DEMO_SPREAD_MS = 2000;
/** Spreads the ghost shows before it fades. */
export const DEMO_SPREADS = 2;
/** Total time the demo stays on screen (ms). */
export const DEMO_DURATION_MS = DEMO_SPREAD_MS * DEMO_SPREADS;
/** Keyframe times shared by the ghost and the hedgehog: rest, press, spread apart, lift, gone. */
export const DEMO_TIMES = [0, 0.2, 0.7, 0.85, 1];
/** The share of each Spread, from its start, when the hedgehog peeks its nose out, and when it curls back. */
export const PEEK_FROM = 0.45;
export const PEEK_TO = 0.9;
/** The progress the hedgehog shows while it peeks: the nose stage, never further. */
export const PEEK_PROGRESS = 0.15;
