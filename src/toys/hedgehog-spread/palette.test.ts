import { describe, expect, it } from 'vitest';
import { palette, source } from './palette';
import { paletteViolations } from '../../shell/art/rules';
import { deltaL, outOfGamut } from '../../shell/art/oklch';

describe('Hedgehog Spread: autumn palette', () => {
  it('paints every token as a concrete hex colour', () => {
    for (const value of Object.values(palette)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('follows the house colour rules', () => {
    expect(paletteViolations(source)).toEqual([]);
  });

  it('keeps the hedgehog colour inside sRGB and clear of the ground it sits on', () => {
    expect(outOfGamut(source.spinesBase)).toBe(false);
    for (const ground of source.corridor) expect(deltaL(source.spinesBase, ground)).toBeGreaterThanOrEqual(source.cast.minBackdropDeltaL);
  });
});
