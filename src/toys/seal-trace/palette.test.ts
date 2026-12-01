import { describe, expect, it } from 'vitest';
import { palette, source } from './palette';
import { paletteViolations } from '../../shell/art/rules';
import { deltaL, outOfGamut } from '../../shell/art/oklch';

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

  it('draws the seal and every fish at the house cast lightness and chroma, all inside sRGB', () => {
    expect(source.sealBody.l).toBe(source.cast.lightness);
    expect(source.sealBody.c).toBe(source.cast.chroma);
    expect(outOfGamut(source.sealBody)).toBe(false);
    for (const h of source.fishHues) expect(outOfGamut({ l: source.cast.lightness, c: source.cast.chroma, h }), `fish hue ${h}`).toBe(false);
  });

  it('keeps the seal’s hue apart from every fish, so the seal never reads as one of them', () => {
    const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    for (const h of source.fishHues) expect(apart(source.sealBody.h, h), `fish hue ${h}`).toBeGreaterThanOrEqual(20);
  });
});
