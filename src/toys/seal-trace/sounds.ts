import type { Voice } from '../../shell/sound';

/**
 * Seal Trace's Toy-local sound recipes (ADR-0004), reached only through the
 * injected `Sound` (ADR-0003). Placeholder pitches, tuned by ear on a device.
 */

/** The catch splash: a short low plop. */
export const splash: Voice = { type: 'sine', freq: 280, bendTo: 120, bendOver: 0.14, peak: 0.14, decay: 0.22 };

/** The catch chime, rising a step with each fish caught (0-based). */
export function chime(n: number): Voice {
  return { type: 'triangle', at: 0.05, freq: 523 * 1.19 ** n, peak: 0.11, decay: 0.4 };
}

/** The happy flip: a rising arpeggio. */
export const flipArpeggio: Voice[] = [523, 659, 784, 1047].map((freq, i) => ({
  type: 'triangle',
  at: i * 0.12,
  freq,
  peak: 0.1,
  decay: 0.45,
}));
