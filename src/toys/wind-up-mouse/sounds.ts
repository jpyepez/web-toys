import type { Voice } from '../../shell/sound';

/**
 * Wind-up Mouse's Toy-local sound recipes (ADR-0004), reached only through the
 * injected `Sound` (ADR-0003). Pitches are tuned by ear on a device.
 */

/** The ratchet tick at each quarter turn: climbs in pitch as the spring tightens (`progress` 0 to 1). */
export const ratchet = (progress: number): Voice => ({
  type: 'square',
  freq: 380 + 520 * Math.min(1, Math.max(0, progress)),
  peak: 0.04,
  decay: 0.04,
});

/** A brighter tick at each full turn. */
export const brightTick: readonly Voice[] = [
  { type: 'triangle', freq: 1040, peak: 0.08, decay: 0.09 },
  { type: 'sine', at: 0.05, freq: 1560, peak: 0.05, decay: 0.09 },
];

/** The zippy run when the mouse is let go: quick rising scurry of ticks, then a squeak. */
export const zip: readonly Voice[] = [
  ...Array.from({ length: 8 }, (_, k): Voice => ({ type: 'square', at: k * 0.07, freq: 420 + k * 70, peak: 0.04, decay: 0.05 })),
  { type: 'sine', at: 0.6, freq: 700, bendTo: 1200, bendOver: 0.2, peak: 0.08, decay: 0.3 },
];
