import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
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

describe('mobile app shell and PWA installability', () => {
  it('renders mobile bottom app navigation on public pages and opens the shortcut guide when clicked', async () => {
    mockApi(publicData);
    const user = userEvent.setup();
    renderApp('/');

    const bottomNav = await screen.findByRole('navigation', { name: /mobile bottom navigation/i });
    expect(within(bottomNav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(bottomNav).getByRole('link', { name: 'Services' })).toHaveAttribute('href', '/services');
    expect(within(bottomNav).getByRole('link', { name: 'Pros' })).toHaveAttribute('href', '/providers');
    expect(within(bottomNav).getByRole('link', { name: 'Shops' })).toHaveAttribute('href', '/shops');
    expect(within(bottomNav).getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');

    const installBtns = screen.getAllByRole('button', { name: /install sevasetu app/i });
    await user.click(installBtns[0]);

    const dialog = await screen.findByRole('dialog', { name: /install sevasetu on your device/i });
    expect(dialog).toHaveTextContent(/add to home screen/i);
  });

  it('triggers native beforeinstallprompt from the mobile install banner and hides after dismissal or install', async () => {
    mockApi(publicData);
    const user = userEvent.setup();
    renderApp('/');

    const promptSpy = vi.fn().mockResolvedValue(undefined);
    const fakeEvent = new Event('beforeinstallprompt');
    fakeEvent.prompt = promptSpy;
    fakeEvent.userChoice = Promise.resolve({ outcome: 'accepted' });

    act(() => {
      window.dispatchEvent(fakeEvent);
    });

    const banner = await screen.findByRole('complementary', { name: /install sevasetu mobile app/i });
    await user.click(within(banner).getByRole('button', { name: 'Install' }));

    await waitFor(() => expect(promptSpy).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: /install sevasetu mobile app/i })).not.toBeInTheDocument()
    );
  });

  it('remembers banner dismissal in localStorage', async () => {
    mockApi(publicData);
    const user = userEvent.setup();
    renderApp('/');

    const fakeEvent = new Event('beforeinstallprompt');
    fakeEvent.prompt = vi.fn();
    fakeEvent.userChoice = Promise.resolve({ outcome: 'dismissed' });
    act(() => {
      window.dispatchEvent(fakeEvent);
    });

    const banner = await screen.findByRole('complementary', { name: /install sevasetu mobile app/i });
    await user.click(within(banner).getByRole('button', { name: /dismiss install banner/i }));

    expect(localStorage.getItem('sevasetu_install_dismissed')).toBe('1');
    expect(screen.queryByRole('complementary', { name: /install sevasetu mobile app/i })).not.toBeInTheDocument();
  });

  it('renders role-aware bottom tabs and sidebar install option in the customer dashboard', async () => {
    loginAs(customerUser);
    mockApi({
      'GET /bookings/my': [],
      'GET /categories': categories,
      'GET /services': services,
    });
    renderApp('/customer/dashboard');

    const bottomNav = await screen.findByRole('navigation', { name: /mobile bottom navigation/i });
    expect(within(bottomNav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/customer/dashboard');
    expect(within(bottomNav).getByRole('link', { name: 'Bookings' })).toHaveAttribute('href', '/customer/bookings');
    expect(within(bottomNav).getByRole('link', { name: 'SOS' })).toHaveAttribute('href', '/customer/emergency');
    expect(screen.getByRole('button', { name: /install app \/ shortcut/i })).toBeInTheDocument();
  });
});
