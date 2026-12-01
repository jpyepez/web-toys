import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Preview } from './Preview';
import { palette } from './palette';

describe('Seal Trace — Preview', () => {
  it('renders a decorative SVG with the real seal and fish', () => {
    const { container } = render(<Preview />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[data-seal-figure]')).not.toBeNull();
    expect(container.querySelectorAll('[data-fish-figure]').length).toBeGreaterThanOrEqual(2);
  });

  it('sources every colour from the palette, with no stroke', () => {
    const values = new Set<string>(Object.values(palette).flat());
    const { container } = render(<Preview />);
    for (const el of container.querySelectorAll('svg *')) {
      const fill = el.getAttribute('fill');
      if (fill && fill !== 'none') expect(values).toContain(fill);
    }
    expect(container.querySelectorAll('[stroke], [stroke-width]')).toHaveLength(0);
  });
});
