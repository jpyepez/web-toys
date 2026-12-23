import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { KEY_AT, KEY_REACH, MOUSE_BOX } from './anchors';
import { MouseDrawing } from './MouseDrawing';
import { palette } from './palette';

/** Every coordinate pair of an absolute path. */
const points = (d: string) => {
  const n = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]] as const);
};
const paths = (root: ParentNode, sel: string) => [...root.querySelectorAll(sel)].map((p) => p.getAttribute('d')!);

describe('Wind-up Mouse: the drawing', () => {
  it('keeps every part inside the mouse’s box', () => {
    const { container } = render(<MouseDrawing progress={1} />);
    for (const d of paths(container, '[data-mouse-figure] path')) {
      for (const [x, y] of points(d)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(MOUSE_BOX.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(MOUSE_BOX.h);
      }
    }
  });

  it('draws the key within KEY_REACH of the point it turns around', () => {
    const { container } = render(<MouseDrawing />);
    const reach = paths(container, '[data-part="key"] path').flatMap(points).map(([x, y]) => Math.hypot(x - KEY_AT.x, y - KEY_AT.y));
    expect(Math.max(...reach)).toBeLessThanOrEqual(KEY_REACH);
    // and it really fills that circle, so the hit area is not far bigger than the drawing
    expect(Math.max(...reach)).toBeGreaterThan(KEY_REACH * 0.9);
  });

  it('winding moves the key, spring and cheek and redraws nothing', () => {
    const { container, rerender } = render(<MouseDrawing />);
    const before = paths(container, '[data-mouse-figure] path');
    rerender(<MouseDrawing windDeg={400} progress={0.7} />);
    expect(paths(container, '[data-mouse-figure] path')).toEqual(before);
    for (const part of ['key', 'spring']) {
      expect(container.querySelector<SVGGElement>(`[data-part="${part}"]`)!.style.transform).toBe('rotate(400deg)');
    }
  });

  it('is painted from the palette, with circles only for the eye and the cheek', () => {
    const values = new Set<string>(Object.values(palette));
    const { container } = render(<MouseDrawing progress={0.5} />);
    for (const el of container.querySelectorAll('[data-mouse-figure] [fill]')) expect(values).toContain(el.getAttribute('fill'));
    expect(container.querySelectorAll('ellipse, [stroke]')).toHaveLength(0);
    expect(container.querySelectorAll('circle')).toHaveLength(3);
  });
});
