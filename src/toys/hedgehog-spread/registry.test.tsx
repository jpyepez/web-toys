import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { registry } from '../registry';
import { visibleToys } from '../../shell/registry';
import { renderApp } from '../../shell/test-support/renderApp';
import { palette } from './palette';
import { OUTRO_MS } from './HedgehogSpread';

describe('Hedgehog Spread: registration', () => {
  it('is registered as a live Toy with a tint, a preview and a winDelayMs', () => {
    const entry = registry.find((t) => t.id === 'hedgehog-spread');
    expect(entry?.title).toBe('Hedgehog Spread');
    expect(entry?.draft).toBeUndefined();
    expect(entry?.tint).toBe(palette.ground);
    expect(entry?.preview).toBeDefined();
    expect(entry?.winDelayMs).toBe(OUTRO_MS);
  });

  it('has a Card in a Preview Deployment, with no draft mark', async () => {
    renderApp('/', { toys: visibleToys(registry, 'preview') });
    const card = await screen.findByRole('link', { name: /Hedgehog Spread/ });
    expect(card).not.toHaveTextContent(/draft/i);
  });

  it('has a Card in production', async () => {
    renderApp('/', { toys: visibleToys(registry, 'production') });
    const card = await screen.findByRole('link', { name: /Hedgehog Spread/ });
    expect(card).toHaveAttribute('href', '/toy/hedgehog-spread');
  });
});
