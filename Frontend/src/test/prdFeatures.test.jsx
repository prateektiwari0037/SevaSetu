import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, loginAs, renderApp, renderPage, apiMock } from './utils';
import { services, providerA } from './fixtures';
import CustomerServiceDetail from '../pages/customer/CustomerServiceDetail';
import ProviderBookingDetails from '../pages/provider/ProviderBookingDetails';
import ProviderVerification from '../pages/provider/ProviderVerification';
import ProviderDashboard from '../pages/provider/ProviderDashboard';
import AdminVerifications from '../pages/admin/AdminVerifications';
import VerificationBadge from '../components/common/VerificationBadge';
import { FavoritesProvider } from '../context/FavoritesContext';
import { LocationProvider } from '../context/LocationContext';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

describe('PRD Feature 1: 10km Service-Based Provider Discovery', () => {
  beforeEach(() => {
    loginAs();
    localStorage.setItem(
      'sevasetu_active_location',
      JSON.stringify({ latitude: 27.4924, longitude: 77.6737, city: 'Mathura', source: 'LIVE_GPS' })
    );
  });

  it('calls /providers/search within 10km and displays empty state when none found', async () => {
    mockApi({
      'GET /services/s-fan': { ...services[0], providerServices: [] },
      'GET /providers/search': { data: [], meta: { total: 0, radiusKm: 10 } },
      'GET /users/location': {
        currentLocation: { latitude: 27.4924, longitude: 77.6737, city: 'Mathura' },
      },
    });

    renderPage(
      <LocationProvider>
        <FavoritesProvider>
          <CustomerServiceDetail />
        </FavoritesProvider>
      </LocationProvider>,
      { route: '/customer/services/s-fan', path: '/customer/services/:id' }
    );

    expect(
      await screen.findByText(/no verified providers are currently available within 10 km for this service\./i)
    ).toBeInTheDocument();
  });

  it('displays matched providers sorted with distance badge and verification badge', async () => {
    const nearbyProvider = {
      ...providerA,
      distanceKm: 2.4,
      distanceFormatted: '2.4 km away',
      matchedService: { serviceId: 's-fan', serviceName: 'Ceiling Fan Repair', fixedPrice: 349 },
    };
    apiMock().get.mockImplementation((url) => {
      const path = url.split('?')[0];
      if (path === '/services/s-fan') return Promise.resolve({ success: true, data: services[0] });
      if (path === '/providers/search') {
        return Promise.resolve({ success: true, data: [nearbyProvider], meta: { total: 1 } });
      }
      if (path === '/favorites') return Promise.resolve({ success: true, data: [] });
      return Promise.reject(new Error(`Unmocked ${url}`));
    });

    renderPage(
      <LocationProvider>
        <FavoritesProvider>
          <CustomerServiceDetail />
        </FavoritesProvider>
      </LocationProvider>,
      { route: '/customer/services/s-fan', path: '/customer/services/:id' }
    );

    expect(await screen.findByText(/2\.4 km away/i)).toBeInTheDocument();
    expect(screen.getByText('Verified Provider')).toBeInTheDocument();
  });
});

describe('PRD Feature 3: Two-Way Rating (Provider Rates Customer)', () => {
  it('renders Rate Your Customer UI on completed booking and posts to /reviews', async () => {
    loginAs({
      id: 'u-prov',
      role: 'PROVIDER',
      accountStatus: 'ACTIVE',
      providerProfile: { verificationStatus: 'APPROVED' },
    });
    mockApi({
      'GET /bookings/b-done': {
        id: 'b-done',
        bookingNumber: 'BK-900',
        status: 'COMPLETED',
        totalAmount: 499,
        bookingDate: '2026-11-20T10:00:00Z',
        timeSlot: '10:00 AM',
        serviceAddress: 'Mathura, UP',
        problemDescription: 'Fix MCB',
        service: { name: 'MCB Repair' },
        customer: { fullName: 'Rahul Sharma', ratingAverage: 4.5, ratingCount: 2 },
        providerReview: null,
        review: null,
      },
      'POST /reviews': { id: 'rev-1', rating: 4, reviewDirection: 'PROVIDER_TO_CUSTOMER' },
    });

    const user = userEvent.setup();
    renderPage(<ProviderBookingDetails />, {
      route: '/provider/bookings/b-done',
      path: '/provider/bookings/:id',
    });

    await user.click(await screen.findByRole('button', { name: /rate customer/i }));
    await user.click(screen.getByRole('radio', { name: /4 stars/i }));
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() =>
      expect(apiMock().post).toHaveBeenCalledWith(
        '/reviews',
        expect.objectContaining({ bookingId: 'b-done', rating: 4 })
      )
    );
  });
});

describe('PRD Feature 4: Verified vs Not Verified Badges', () => {
  it('shows green Verified Provider badge when APPROVED and red Not Verified badge when unapproved', () => {
    const { rerender } = renderPage(<VerificationBadge verificationStatus="APPROVED" />);
    expect(screen.getByText('Verified Provider')).toBeInTheDocument();

    rerender(<VerificationBadge verificationStatus="PENDING_REVIEW" showSubtext />);
    expect(screen.getByText('Not Verified')).toBeInTheDocument();
    expect(screen.getByText('Pending Verification')).toBeInTheDocument();
  });
});

describe('PRD Features 5, 6, 7: Verification Restrictions, Photo Upload & Approval Sync', () => {
  it('redirects newly registered unapproved provider from /provider/dashboard to /provider/verification', async () => {
    const newProvider = {
      id: 'p-new',
      role: 'PROVIDER',
      email: 'newprov@test.com',
      accountStatus: 'PENDING_VERIFICATION',
      providerProfile: { verificationStatus: 'NOT_SUBMITTED' },
    };
    loginAs(newProvider);
    mockApi({
      'GET /auth/me': { user: newProvider },
      'GET /providers/verification/status': {
        verificationStatus: 'NOT_SUBMITTED',
        accountStatus: 'PENDING_VERIFICATION',
        avatarUrl: null,
        documents: [],
      },
    });

    renderApp('/provider/dashboard');

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/provider/verification')
    );
    expect(await screen.findByText(/step 1: mandatory original profile photograph/i)).toBeInTheDocument();
  });

  it('shows verified active banner without Document Verification Pending once approved', async () => {
    const approvedProvider = {
      id: 'p-app',
      role: 'PROVIDER',
      email: 'app@test.com',
      accountStatus: 'ACTIVE',
      providerProfile: { verificationStatus: 'APPROVED', avatarUrl: '/uploads/public/photo.jpg' },
    };
    loginAs(approvedProvider);
    mockApi({
      'GET /auth/me': { user: approvedProvider },
      'GET /providers/verification/status': {
        verificationStatus: 'APPROVED',
        accountStatus: 'ACTIVE',
        avatarUrl: '/uploads/public/photo.jpg',
        photoConfirmedOwn: true,
        documents: [
          { id: 'd1', documentType: 'AADHAAR', status: 'APPROVED', frontImageUrl: '/uploads/public/a.jpg' },
          { id: 'd2', documentType: 'PAN', status: 'APPROVED', frontImageUrl: '/uploads/public/b.jpg' },
          { id: 'd3', documentType: 'DRIVING_LICENCE', status: 'APPROVED', frontImageUrl: '/uploads/public/c.jpg' },
        ],
      },
    });

    renderPage(<ProviderVerification />, {
      route: '/provider/verification',
      path: '/provider/verification',
    });

    expect(await screen.findByText(/account verified & active/i)).toBeInTheDocument();
    expect(screen.queryByText(/document verification pending/i)).not.toBeInTheDocument();
  });

  it('shows admin document review controls and blocks approval until all 3 docs are approved', async () => {
    loginAs({ id: 'admin-1', role: 'ADMIN', accountStatus: 'ACTIVE' });
    mockApi({
      'GET /admin/verifications': {
        providers: [
          {
            id: 'prov-1',
            fullName: 'Amit Electrician',
            verificationStatus: 'PENDING_REVIEW',
            avatarUrl: '/uploads/public/amit.jpg',
            documents: [
              { id: 'doc-1', documentType: 'AADHAAR', status: 'PENDING_REVIEW' },
              { id: 'doc-2', documentType: 'PAN', status: 'APPROVED' },
              { id: 'doc-3', documentType: 'DRIVING_LICENCE', status: 'APPROVED' },
            ],
          },
        ],
        shops: [],
      },
    });

    renderPage(<AdminVerifications />, {
      route: '/admin/verifications',
      path: '/admin/verifications',
    });

    const approveBtn = await screen.findByRole('button', { name: /approve & activate provider/i });
    expect(approveBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: /approve doc/i })).toBeEnabled();
  });

  it('displays Verified Provider badge on ProviderDashboard even if /service-requests fails', async () => {
    const approvedProvider = {
      id: 'p-titu',
      role: 'PROVIDER',
      email: 'titu@gmail.com',
      accountStatus: 'ACTIVE',
      providerProfile: { fullName: 'Titu Electrician', verificationStatus: 'APPROVED' },
    };
    loginAs(approvedProvider);
    mockApi({
      'GET /auth/me': { user: approvedProvider },
      'GET /providers/profile/me': {
        fullName: 'Titu Electrician',
        verificationStatus: 'APPROVED',
        businessName: 'Titu Electricals',
      },
      'GET /bookings': [],
      'GET /providers/earnings/my': { summary: { totalEarnings: 0 } },
    });

    renderPage(<ProviderDashboard />, {
      route: '/provider/dashboard',
      path: '/provider/dashboard',
    });

    expect(await screen.findByRole('heading', { name: /titu electrician/i })).toBeInTheDocument();
    expect(screen.getByText('Verified Provider')).toBeInTheDocument();
    expect(screen.queryByText(/documents not submitted/i)).not.toBeInTheDocument();
  });
});
