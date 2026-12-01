import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { registry } from '../registry';
import { visibleToys } from '../../shell/registry';
import { renderApp } from '../../shell/test-support/renderApp';
import { palette } from './palette';
import { OUTRO_MS } from './SealTrace';

describe('Seal Trace — registration', () => {
  it('is registered as a Draft Toy with a tint, a preview and a winDelayMs', () => {
    const entry = registry.find((t) => t.id === 'seal-trace');
    expect(entry?.title).toBe('Seal Trace');
    expect(entry?.draft).toBe(true);
    expect(entry?.tint).toBe(palette.water);
    expect(entry?.preview).toBeDefined();
    expect(entry?.winDelayMs).toBe(OUTRO_MS);
  });

  it('has a Card, with a draft mark, in a Preview Deployment', async () => {
    renderApp('/', { toys: visibleToys(registry, 'preview') });
    const card = await screen.findByRole('link', { name: /Seal Trace/ });
    expect(card).toHaveTextContent(/draft/i);
  });

  it('has no Card in production', async () => {
    renderApp('/', { toys: visibleToys(registry, 'production') });
    await screen.findByRole('link', { name: /Pond Leap/ });
    expect(screen.queryByRole('link', { name: /Seal Trace/ })).toBeNull();
  });
});
