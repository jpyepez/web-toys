import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { registry } from '../registry';
import { visibleToys } from '../../shell/registry';
import { renderApp } from '../../shell/test-support/renderApp';
import { palette } from './palette';
import { OUTRO_MS } from './HedgehogSpread';

describe('Hedgehog Spread: registration', () => {
  it('is registered as a Draft Toy with a tint, a preview and a winDelayMs', () => {
    const entry = registry.find((t) => t.id === 'hedgehog-spread');
    expect(entry?.title).toBe('Hedgehog Spread');
    expect(entry?.draft).toBe(true);
    expect(entry?.tint).toBe(palette.ground);
    expect(entry?.preview).toBeDefined();
    expect(entry?.winDelayMs).toBe(OUTRO_MS);
  });

  it('has a Card, marked as a draft, in a Preview Deployment', async () => {
    renderApp('/', { toys: visibleToys(registry, 'preview') });
    const card = await screen.findByRole('link', { name: /Hedgehog Spread/ });
    expect(card).toHaveTextContent(/draft/i);
    expect(card).toHaveAttribute('href', '/toy/hedgehog-spread');
  });

  it('has no Card in production', async () => {
    renderApp('/', { toys: visibleToys(registry, 'production') });
    expect(await screen.findByRole('link', { name: /Pond Leap/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Hedgehog Spread/ })).toBeNull();
  });
});
