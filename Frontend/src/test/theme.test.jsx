import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderApp, loginAs, customerUser } from './utils';
import { categories, services } from './fixtures';

vi.mock('../services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

const publicData = { 'GET /categories': categories, 'GET /services': services, 'GET /shops': [] };

describe('dark and light theme toggle', () => {
  it('toggles between light and dark theme from the public navbar and persists to localStorage', async () => {
    mockApi(publicData);
    const user = userEvent.setup();
    renderApp('/');

    const toDark = await screen.findByRole('button', { name: /switch to dark theme/i });
    expect(toDark).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).not.toHaveClass('dark');

    await user.click(toDark);

    await waitFor(() => expect(document.documentElement).toHaveClass('dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('sevasetu_theme')).toBe('dark');

    const toLight = screen.getByRole('button', { name: /switch to light theme/i });
    expect(toLight).toHaveAttribute('aria-pressed', 'true');

    await user.click(toLight);

    await waitFor(() => expect(document.documentElement).not.toHaveClass('dark'));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('sevasetu_theme')).toBe('light');
  });

  it('restores saved dark theme from localStorage on load', async () => {
    localStorage.setItem('sevasetu_theme', 'dark');
    mockApi(publicData);
    renderApp('/');

    const toggle = await screen.findByRole('button', { name: /switch to light theme/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('provides a theme toggle on auth pages', async () => {
    mockApi(publicData);
    const user = userEvent.setup();
    renderApp('/login');

    const toggle = await screen.findByRole('button', { name: /switch to dark theme/i });
    await user.click(toggle);

    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('sevasetu_theme')).toBe('dark');
  });

  it('provides working theme toggles inside the dashboard workspace', async () => {
    loginAs(customerUser);
    mockApi({
      'GET /bookings/my': [],
      'GET /categories': categories,
      'GET /services': services,
    });
    const user = userEvent.setup();
    renderApp('/customer/dashboard');

    const toggles = await screen.findAllByRole('button', { name: /switch to dark theme/i });
    expect(toggles.length).toBeGreaterThanOrEqual(1);

    await user.click(toggles[0]);

    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('sevasetu_theme')).toBe('dark');
    expect(screen.getAllByRole('button', { name: /switch to light theme/i }).length).toBeGreaterThanOrEqual(1);
  });
});
