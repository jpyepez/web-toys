/** Idle delay before the ghost-finger Twist demo appears (ms). */
export const IDLE_DEMO_DELAY_MS = 2500;
/** One ghost Twist: two fingertips press the key, turn it a quarter turn, lift off (ms). */
export const DEMO_TWIST_MS = 2000;
/** Twists the ghost shows before it rests. */
export const DEMO_TWISTS = 2;
/** Total time the demo stays on screen (ms). */
export const DEMO_DURATION_MS = DEMO_TWIST_MS * DEMO_TWISTS;
/** Keyframe times shared by the ghost and the key: rest, press, turned, lift, gone. */
export const DEMO_TIMES = [0, 0.2, 0.7, 0.85, 1];
/** How the key turns under the ghost's fingers, and how it slips back once they lift: the same times as the ghost. */
export const DEMO_TURN_EASE = `${Math.round((DEMO_TIMES[2] - DEMO_TIMES[1]) * DEMO_TWIST_MS)}ms ease-in-out`;
export const DEMO_RETURN_EASE = `${Math.round((DEMO_TIMES[4] - DEMO_TIMES[3] + DEMO_TIMES[1]) * DEMO_TWIST_MS)}ms ease-in-out`;
/** The turn (degrees) the demo shows the key make in each Twist. The key never keeps it. */
export const DEMO_TURN_DEG = 90;
