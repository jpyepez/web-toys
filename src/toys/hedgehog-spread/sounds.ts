import type { Voice } from '../../shell/sound';

/**
 * Hedgehog Spread's Toy-local sound recipes (ADR-0004), reached only through
 * the injected `Sound` (ADR-0003). Pitches are tuned by ear on a device.
 */

/** The happy snuffle at a hedgehog's pop-open: two quick sniffs, then a soft rising squeak. */
export const snuffle: readonly Voice[] = [
  { type: 'triangle', freq: 330, bendTo: 400, bendOver: 0.05, peak: 0.07, decay: 0.09 },
  { type: 'triangle', at: 0.11, freq: 350, bendTo: 440, bendOver: 0.05, peak: 0.07, decay: 0.09 },
  { type: 'sine', at: 0.24, freq: 440, bendTo: 760, bendOver: 0.22, peak: 0.1, decay: 0.34 },
];
