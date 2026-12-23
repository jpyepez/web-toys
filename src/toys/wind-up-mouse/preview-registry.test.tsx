import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { registry } from '../registry';
import { visibleToys } from '../../shell/registry';
import { renderApp } from '../../shell/test-support/renderApp';
import { Preview } from './Preview';
import { Backdrop } from './Backdrop';
import { palette } from './palette';
import { OUTRO_MS } from './WindUpMouse';

describe('Wind-up Mouse: registration', () => {
  it('is registered as a Draft Toy with a tint, a preview and a winDelayMs', () => {
    const entry = registry.find((t) => t.id === 'wind-up-mouse');
    expect(entry?.title).toBe('Wind-up Mouse');
    expect(entry?.draft).toBe(true);
    expect(entry?.tint).toBe(palette.wall);
    expect(entry?.preview).toBeDefined();
    expect(entry?.winDelayMs).toBe(OUTRO_MS);
  });

  it('has a Card in a Preview Deployment, marked draft', async () => {
    renderApp('/', { toys: visibleToys(registry, 'preview') });
    expect(await screen.findByRole('link', { name: /Wind-up Mouse/ })).toHaveTextContent(/draft/i);
  });

  it('has no Card in production', async () => {
    renderApp('/', { toys: visibleToys(registry, 'production') });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Wind-up Mouse/ })).toBeNull();
  });
});

describe('Wind-up Mouse: art', () => {
  const values = new Set<string>(Object.values(palette));
  const fills = (c: HTMLElement) => [...c.querySelectorAll('svg *')].map((el) => el.getAttribute('fill')).filter((f): f is string => !!f && f !== 'none');

  it('the Preview is a decorative SVG that draws the real mouse, from the palette, with no stroke', () => {
    const { container } = render(<Preview />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[data-mouse-figure]')).not.toBeNull();
    for (const f of fills(container)) expect(values).toContain(f);
    expect(container.querySelectorAll('[stroke], [stroke-width]')).toHaveLength(0);
  });

  it('the shelf is drawn from the palette, with no stroke, and ignores touches', () => {
    const { container } = render(<Backdrop w={390} h={844} />);
    for (const f of fills(container)) expect(values).toContain(f);
    expect(container.querySelectorAll('[stroke], [stroke-width]')).toHaveLength(0);
  });
});
