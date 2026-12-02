import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage, mockApi, apiMock, fail } from './utils';
import AdminPayments from '../pages/admin/AdminPayments';
import ProviderAvailability from '../pages/provider/ProviderAvailability';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const pages = import.meta.glob('../pages/**/*.jsx');
const legacyPages = [
  'admin/AdminBookings', 'admin/AdminCategories', 'admin/AdminComplaints',
  'admin/AdminPayments', 'admin/AdminProviders', 'admin/AdminQuotations',
  'admin/AdminReports', 'admin/AdminServices', 'admin/AdminSettings',
  'admin/AdminSubscriptions', 'admin/AdminUsers', 'admin/AdminVerifications',
  'customer/CompareQuotations', 'customer/EmergencyBooking',
  'provider/AddProviderService', 'provider/ProviderAvailability',
  'provider/ProviderBookingDetails', 'provider/ProviderBookings',
  'provider/ProviderEarnings', 'provider/ProviderNotifications', 'provider/ProviderProfile',
  'provider/ProviderQuotations', 'provider/ProviderReviews', 'provider/ProviderServices',
  'provider/ProviderVerification', 'public/ProviderDetail', 'public/ServiceDetail',
  'public/ShopDetail', 'shop/ShopCatalog', 'shop/ShopDashboard', 'shop/ShopInquiries',
  'shop/ShopProfile', 'shop/ShopSettings', 'shop/ShopVerification',
];

describe('legacy page request failures', () => {
  it.each(legacyPages)('%s displays a failed request and allows another attempt', async (name) => {
    mockApi();
    apiMock().get.mockImplementation(() => fail('Connection unavailable', 503));
    const Page = (await pages[`../pages/${name}.jsx`]()).default;
    renderPage(<Page />, { route: '/item-1', path: '/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection unavailable');
    const calls = apiMock().get.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(apiMock().get.mock.calls.length).toBeGreaterThan(calls));
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection unavailable');
  });

  it('recovers the payments page without treating a failed request as zero revenue', async () => {
    mockApi({ 'GET /payments/history': () => fail('Payments unavailable', 503) });
    renderPage(<AdminPayments />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Payments unavailable');
    expect(screen.queryByText('Transaction Ledger (0)')).not.toBeInTheDocument();
    mockApi({ 'GET /payments/history': [] });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: /payments.*commission accounting/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('recovers the saved schedule and reports save failures inline', async () => {
    mockApi({ 'GET /providers/profile/me': () => fail('Schedule unavailable', 503) });
    renderPage(<ProviderAvailability />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Schedule unavailable');
    expect(screen.queryByRole('button', { name: 'Save Schedule' })).not.toBeInTheDocument();
    mockApi({
      'GET /providers/profile/me': { isAvailable: true },
      'PATCH /providers/availability/my': () => fail('Please try saving again', 503),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save Schedule' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try saving again');
    expect(screen.getByRole('button', { name: 'Save Schedule' })).toBeEnabled();
  });
});
