import { describe, expect, it } from 'vitest';
import { palette, source } from './palette';
import { paletteViolations } from '../../shell/art/rules';
import { deltaL } from '../../shell/art/oklch';

describe('Seal Trace — palette', () => {
  it('paints every token as a concrete hex colour', () => {
    for (const value of Object.values(palette).flat()) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('follows the house colour rules', () => {
    expect(paletteViolations(source)).toEqual([]);
  });

  it('keeps the seal clear of the sea and the floe it swims across and rests on', () => {
    for (const c of source.corridor) expect(deltaL(source.sealBody, c)).toBeGreaterThanOrEqual(source.cast.minBackdropDeltaL);
  });
});
