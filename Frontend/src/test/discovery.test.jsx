import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, loginAs, renderPage, currentLocation, apiMock, fail } from './utils';
import { categories, services, providerA, providerB, serviceDetail } from './fixtures';
import CustomerServices from '../pages/customer/CustomerServices';
import CustomerServiceDetail from '../pages/customer/CustomerServiceDetail';
import CustomerProviders from '../pages/customer/CustomerProviders';
import CustomerProviderDetail from '../pages/customer/CustomerProviderDetail';
import { FavoritesProvider } from '../context/FavoritesContext';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const servicesCalls = () => apiMock().get.mock.calls.filter(([url]) => url === '/services');

describe('service discovery (search providers by service)', () => {
  beforeEach(() => {
    loginAs();
    mockApi({
      'GET /categories': categories,
      'GET /services': services,
      'GET /providers/nearby': [providerA, providerB],
      'GET /providers/search': { data: [providerA], meta: { total: 1 } },
    });
  });

  it('shows a loading skeleton, then renders providers offering services', async () => {
    renderPage(
      <FavoritesProvider>
        <CustomerServices />
      </FavoritesProvider>,
      { route: '/customer/services', path: '/customer/services' }
    );
    expect(screen.getByRole('status')).toHaveTextContent(/searching providers/i);
    expect(await screen.findByRole('link', { name: 'Sharma Electricals' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Meera Patil' })).toBeInTheDocument();
    expect(screen.getByText(/2 providers found/i)).toBeInTheDocument();
  });

  it('searches providers by typed service keyword and stores search filter in URL', async () => {
    const user = userEvent.setup();
    renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    await screen.findByRole('link', { name: 'Sharma Electricals' });

    await user.type(screen.getByRole('searchbox'), 'Tap Leakage');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'Sharma Electricals' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Meera Patil' })).toBeInTheDocument();
    expect(currentLocation()).toContain('search=Tap');
  });

  it('filters providers by category via the quick chips', async () => {
    const user = userEvent.setup();
    renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    await screen.findByRole('link', { name: 'Sharma Electricals' });
    await user.click(screen.getByRole('button', { name: 'Plumber', pressed: false }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Sharma Electricals' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Meera Patil' })).toBeInTheDocument();
  });

  it('filters providers by selecting a specific service from dropdown', async () => {
    const user = userEvent.setup();
    renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    await screen.findByRole('link', { name: 'Sharma Electricals' });
    await user.selectOptions(screen.getByLabelText(/filter by specific service/i), 's-fan');
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Meera Patil' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Sharma Electricals' })).toBeInTheDocument();
  });

  it('paginates provider results (9 per page)', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...providerA,
      id: `p-${i}`,
      businessName: `Provider ${i + 1}`,
    }));
    mockApi({ 'GET /categories': [], 'GET /services': [], 'GET /providers/nearby': many });
    const user = userEvent.setup();
    renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    expect(await screen.findByRole('link', { name: 'Provider 1' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Provider 10' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByRole('link', { name: 'Provider 10' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows an empty state and an error state with retry', async () => {
    mockApi({ 'GET /categories': [], 'GET /services': [], 'GET /providers/nearby': [] });
    const { unmount } = renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    expect(await screen.findByText(/no providers match your filters/i)).toBeInTheDocument();
    unmount();

    let calls = 0;
    mockApi({
      'GET /categories': [],
      'GET /services': [],
      'GET /providers/nearby': () => (++calls === 1 ? fail('Server down', 500) : Promise.resolve({ success: true, data: [providerA] })),
    });
    const user = userEvent.setup();
    renderPage(<CustomerServices />, { route: '/customer/services', path: '/customer/services' });
    expect(await screen.findByText('Server down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('link', { name: 'Sharma Electricals' })).toBeInTheDocument();
  });

  it('service detail lists eligible providers with their fixed price and a booking link', async () => {
    mockApi({ 'GET /services/s-fan': serviceDetail });
    renderPage(
      <FavoritesProvider>
        <CustomerServiceDetail />
      </FavoritesProvider>,
      { route: '/customer/services/s-fan', path: '/customer/services/:id' }
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Ceiling Fan Repair' })).toBeInTheDocument();
    const card = screen.getByRole('article');
    expect(within(card).getByText('Sharma Electricals')).toBeInTheDocument();
    expect(within(card).getByText('₹349')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /book ceiling fan repair with sharma electricals/i })).toHaveAttribute(
      'href',
      '/customer/book/s-fan?providerId=p-ravi'
    );
  });

  it('service detail shows not-found for a 404', async () => {
    mockApi({ 'GET /services/missing': () => fail('Service not found', 404) });
    renderPage(<CustomerServiceDetail />, { route: '/customer/services/missing', path: '/customer/services/:id' });
    expect(await screen.findByText('Service not found', { selector: 'p.font-semibold' })).toBeInTheDocument();
  });
});

describe('provider discovery', () => {
  beforeEach(() => {
    loginAs();
    mockApi({ 'GET /categories': categories, 'GET /providers/nearby': [providerA, providerB] });
  });

  it('lists providers with rating, experience, area, verification and price', async () => {
    renderPage(
      <FavoritesProvider>
        <CustomerProviders />
      </FavoritesProvider>,
      { route: '/customer/providers', path: '/customer/providers' }
    );
    const card = (await screen.findByRole('link', { name: 'Sharma Electricals' })).closest('article');
    expect(within(card).getByLabelText('Rated 4.7 out of 5')).toBeInTheDocument();
    expect(within(card).getByText('Verified Provider')).toBeInTheDocument();
    expect(within(card).getByText(/6 yrs experience/)).toBeInTheDocument();
    expect(within(card).getByText(/Andheri, Mumbai · PIN 400053/)).toBeInTheDocument();
    expect(within(card).getByText('₹349')).toBeInTheDocument();
    expect(within(card).getByText(/Mon, Tue, Wed, Thu, Fri, Sat/)).toBeInTheDocument();
  });

  it('passes server filters and applies city client-side', async () => {
    const user = userEvent.setup();
    renderPage(<CustomerProviders />, { route: '/customer/providers', path: '/customer/providers' });
    await screen.findByRole('link', { name: 'Sharma Electricals' });
    await user.type(screen.getByLabelText(/^city$/i), 'pune');
    await user.click(screen.getByLabelText(/available now/i));
    await user.click(screen.getByRole('button', { name: /^apply$/i }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Sharma Electricals' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Meera Patil' })).toBeInTheDocument();
    const last = apiMock().get.mock.calls.filter(([u]) => u === '/providers/nearby').at(-1);
    expect(last[1].params).toEqual({ isAvailable: 'true' });
  });

  it('provider detail shows services with book links and weekly hours', async () => {
    mockApi({ 'GET /providers/p-ravi': providerA });
    renderPage(<CustomerProviderDetail />, { route: '/customer/providers/p-ravi', path: '/customer/providers/:id' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Sharma Electricals' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /book ceiling fan repair with sharma electricals/i })).toHaveAttribute(
      'href',
      '/customer/book/s-fan?providerId=p-ravi'
    );
    expect(screen.getByText('Monday')).toBeInTheDocument();
    expect(screen.getByText(/no reviews yet/i)).toBeInTheDocument();
  });

  it('disables booking for an unverified provider', async () => {
    mockApi({ 'GET /providers/p-x': { ...providerA, id: 'p-x', verificationStatus: 'PENDING' } });
    renderPage(<CustomerProviderDetail />, { route: '/customer/providers/p-x', path: '/customer/providers/:id' });
    expect(await screen.findByText(/not verified yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book now/i })).toBeDisabled();
  });
});
