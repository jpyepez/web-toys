import { describe, expect, it } from 'vitest';
import { palette, source } from './palette';
import { paletteViolations } from '../../shell/art/rules';
import { deltaL, outOfGamut } from '../../shell/art/oklch';

describe('Wind-up Mouse: shelf palette', () => {
  it('paints every token as a concrete hex colour', () => {
    for (const value of Object.values(palette)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('follows the house colour rules', () => {
    expect(paletteViolations(source)).toEqual([]);
  });

  it('keeps the tin and the key inside sRGB and clear of the shelf they sit against', () => {
    for (const c of [source.tinBase, source.keyBase]) {
      expect(outOfGamut(c)).toBe(false);
      for (const ground of source.corridor) expect(deltaL(c, ground)).toBeGreaterThanOrEqual(source.cast.minBackdropDeltaL);
    }
  });
});
