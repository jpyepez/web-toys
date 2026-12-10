import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HedgehogDrawing, Apple, APPLE_AT, APPLE_SIZE, BALL_CENTRE, FOOT_Y, VB } from './HedgehogDrawing';

/**
 * The hedgehog drawing's geometry promises: every part inside its 100x100 box at
 * every progress (the layout keeps BOXES apart and on the ground, so a part
 * outside its box would break that unseen), feet on the feet line, and the same
 * picture every time for the same progress.
 */

const PROGRESS = Array.from({ length: 21 }, (_, i) => i / 20).concat([0.15]);

/** Every coordinate pair in a path's `d`, as numbers. */
function points(d: string): Array<[number, number]> {
  const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push([nums[i], nums[i + 1]]);
  return out;
}

function extent(c: HTMLElement) {
  const pts: Array<[number, number]> = [];
  c.querySelectorAll('path').forEach((p) => pts.push(...points(p.getAttribute('d') ?? '')));
  c.querySelectorAll('circle').forEach((el) => {
    const cx = Number(el.getAttribute('cx'));
    const cy = Number(el.getAttribute('cy'));
    const r = Number(el.getAttribute('r'));
    pts.push([cx - r, cy - r], [cx + r, cy + r]);
  });
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

describe('HedgehogDrawing', () => {
  it('keeps every part inside its box at every progress, including the idle peek', () => {
    for (const p of PROGRESS) {
      const { container, unmount } = render(<HedgehogDrawing progress={p} />);
      const e = extent(container);
      expect(e.minX, `progress ${p}`).toBeGreaterThanOrEqual(0);
      expect(e.maxX, `progress ${p}`).toBeLessThanOrEqual(VB);
      expect(e.minY, `progress ${p}`).toBeGreaterThanOrEqual(0);
      expect(e.maxY, `progress ${p}`).toBeLessThanOrEqual(VB);
      unmount();
    }
  });

  it('stands on the feet line: nothing reaches far below it', () => {
    for (const p of PROGRESS) {
      const { container, unmount } = render(<HedgehogDrawing progress={p} />);
      expect(extent(container).maxY, `progress ${p}`).toBeLessThanOrEqual(FOOT_Y + 5);
      expect(extent(container).maxY, `progress ${p}`).toBeGreaterThanOrEqual(FOOT_Y - 1);
      unmount();
    }
  });

  it('shows the parts in order: nothing curled, the nose, then feet and eye, then the face', () => {
    const parts = (p: number) => {
      const { container, unmount } = render(<HedgehogDrawing progress={p} />);
      const got = [...container.querySelectorAll('[data-part]')].map((el) => el.getAttribute('data-part'));
      unmount();
      return got;
    };
    expect(parts(0)).not.toContain('nose');
    expect(parts(0.15)).toContain('nose');
    expect(parts(0.15)).not.toContain('feet');
    expect(parts(0.5)).toEqual(expect.arrayContaining(['nose', 'feet', 'eye']));
    expect(parts(0.5)).not.toContain('face');
    expect(parts(1)).toEqual(expect.arrayContaining(['nose', 'feet', 'eye', 'face']));
  });

  it('is the same picture every time for the same progress', () => {
    const html = (p: number) => {
      const { container, unmount } = render(<HedgehogDrawing progress={p} />);
      const out = container.innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, '');
      unmount();
      return out;
    };
    expect(html(0.4)).toBe(html(0.4));
  });

  it('puts its anchors inside the box: the ball centre, and the apple on the open back', () => {
    for (const v of [BALL_CENTRE.x, BALL_CENTRE.y, APPLE_AT.x, APPLE_AT.y]) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
    expect(APPLE_AT.y - APPLE_SIZE / 2).toBeGreaterThan(0);
  });

  it('draws the apple from filled paths only', () => {
    const { container } = render(<Apple />);
    expect(container.querySelector('[stroke]')).toBeNull();
    expect(container.querySelectorAll('path').length).toBeGreaterThan(3);
  });
});
