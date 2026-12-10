import { stream } from '../../shell/art/rng';

/** The scene seed. Fixed, so the leaf litter is the one that was judged, every load. */
export const LITTER_SEED = 4271;
export const LEAVES = 44;
/** A leaf's length in the square's units: small, so the litter is a mass, not a cast. */
const LEAF_LEN = 1.5;

export type Leaf = { d: string; tone: 'orange' | 'red' | 'gold' };

/** A scatter of fallen leaves over the lower part of a 100x100 square. */
export function leafLitter(seed = LITTER_SEED, count = LEAVES): Leaf[] {
  const rnd = stream(seed, 'litter');
  const tones = ['orange', 'red', 'gold'] as const;
  return Array.from({ length: count }, (_, i) => {
    const x = ((i + rnd() * 0.8) / count) * 100;
    const y = 62 + rnd() * 36;
    const a = rnd() * Math.PI;
    const dx = Math.cos(a) * LEAF_LEN;
    const dy = Math.sin(a) * LEAF_LEN;
    const wx = -Math.sin(a) * LEAF_LEN * 0.4;
    const wy = Math.cos(a) * LEAF_LEN * 0.4;
    const d = `M${(x - dx).toFixed(2)} ${(y - dy).toFixed(2)} Q${(x + wx).toFixed(2)} ${(y + wy).toFixed(2)} ${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)} Q${(x - wx).toFixed(2)} ${(y - wy).toFixed(2)} ${(x - dx).toFixed(2)} ${(y - dy).toFixed(2)} Z`;
    return { d, tone: tones[Math.floor(rnd() * 3)] };
  });
}
