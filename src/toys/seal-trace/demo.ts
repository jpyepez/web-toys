/** Idle delay before the ghost-finger Trace demo appears (ms). Seal Trace's own copy. */
export const IDLE_DEMO_DELAY_MS = 2500;
/** One ghost Trace: press by the seal, draw to a fish, let go (ms). */
export const DEMO_TRACE_MS = 2000;
/** Traces the ghost shows before it fades. */
export const DEMO_TRACES = 2;
/** Total time the demo stays on screen (ms). */
export const DEMO_DURATION_MS = DEMO_TRACE_MS * DEMO_TRACES;
/** Keyframe times: rest, press, drawn to the fish, let go. */
export const DEMO_TIMES = [0, 0.15, 0.7, 0.8, 1];
