import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, loginAs, renderApp, renderPage, apiMock, customerUser } from './utils';
import { addresses, categories, providerA, providerB, services } from './fixtures';
import CustomerServices from '../pages/customer/CustomerServices';
import BookService from '../pages/customer/BookService';
import CustomerProfile from '../pages/customer/CustomerProfile';
import ProviderBookings from '../pages/provider/ProviderBookings';
import ProviderBookingDetails from '../pages/provider/ProviderBookingDetails';
import BookingDetails from '../pages/customer/BookingDetails';
import CustomerBookings from '../pages/customer/CustomerBookings';
import ProviderVerification from '../pages/provider/ProviderVerification';
import ProviderProfile from '../pages/provider/ProviderProfile';
import AdminComplaints from '../pages/admin/AdminComplaints';
import AdminUsers from '../pages/admin/AdminUsers';
import AdminProviders from '../pages/admin/AdminProviders';
import AdminDashboard from '../pages/admin/AdminDashboard';
import AdminVerifications from '../pages/admin/AdminVerifications';
import { FavoritesProvider } from '../context/FavoritesContext';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe('Browse Services -> Book Provider -> Accepted Contact Flow', () => {
  beforeEach(() => {
    loginAs();
  });

  it('shows Book Now button on verified provider cards in Browse Services even without selecting serviceId', async () => {
    mockApi({
      'GET /categories': categories,
      'GET /services': services,
      'GET /providers/nearby': [providerA, providerB],
    });

    renderPage(
      <FavoritesProvider>
        <CustomerServices />
      </FavoritesProvider>,
      { route: '/customer/services', path: '/customer/services' }
    );

    const bookRavi = await screen.findByRole('link', { name: 'Book Sharma Electricals' });
    expect(bookRavi).toHaveAttribute('href', '/customer/book/s-fan?providerId=p-ravi');

    const bookMeera = screen.getByRole('link', { name: 'Book Meera Patil' });
    expect(bookMeera).toHaveAttribute('href', '/customer/book/s-tap?providerId=p-meera');
  });

  it('links to /customer/book?providerId=... when a provider offers multiple services and preserves provider in ServicePicker', async () => {
    const multiServiceProvider = {
      ...providerA,
      id: 'p-multi',
      businessName: 'Multi Fix Pros',
      services: [
        { id: 'ps1', serviceId: 's-fan', customPrice: 349, service: services[0] },
        { id: 'ps2', serviceId: 's-tap', customPrice: 249, service: services[1] },
      ],
    };
    mockApi({
      'GET /categories': categories,
      'GET /services': services,
      'GET /providers/nearby': [multiServiceProvider],
      'GET /providers/p-multi': multiServiceProvider,
    });

    const { unmount } = renderPage(
      <FavoritesProvider>
        <CustomerServices />
      </FavoritesProvider>,
      { route: '/customer/services', path: '/customer/services' }
    );

    const bookMulti = await screen.findByRole('link', { name: 'Book Multi Fix Pros' });
    expect(bookMulti).toHaveAttribute('href', '/customer/book?providerId=p-multi');
    unmount();

    renderPage(<BookService />, { route: '/customer/book?providerId=p-multi', path: '/customer/book' });
    expect(await screen.findByText('Selected Provider')).toBeInTheDocument();
    expect(screen.getByText('Multi Fix Pros')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ceiling fan repair/i })).toHaveAttribute(
      'href',
      '/customer/book/s-fan?providerId=p-multi'
    );
  });

  it('keeps preset verified provider selected in BookingWizard even when service.providerServices uses Mongoose ps.providerId', async () => {
    const mongooseShapedService = {
      ...services[0],
      providerServices: [{ id: 'ps1', serviceId: 's-fan', fixedPrice: 349, providerId: providerA }],
    };
    mockApi({
      'GET /services/s-fan': mongooseShapedService,
      'GET /users/addresses': addresses,
      'GET /providers/p-ravi': providerA,
      'GET /providers/p-ravi/availability': { slots: [{ label: '10:00 AM - 12:00 PM', available: true }] },
      'POST /bookings': {
        id: 'b-sent',
        bookingNumber: 'BK-999',
        status: 'PENDING',
        bookingDate: '2026-12-10',
        timeSlot: '10:00 AM - 12:00 PM',
        totalAmount: 349,
        provider: providerA,
      },
    });

    const user = userEvent.setup();
    renderPage(<BookService />, {
      route: '/customer/book/s-fan?providerId=p-ravi',
      path: '/customer/book/:serviceId',
    });

    expect(await screen.findByRole('radio', { name: /sharma electricals/i })).toBeChecked();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(await screen.findByRole('button', { name: /continue/i }));

    await user.type(screen.getByLabelText(/select date/i), '2026-12-10');
    await user.click(await screen.findByRole('radio', { name: '10:00 AM - 12:00 PM' }));
    await user.type(screen.getByLabelText(/describe the problem/i), 'Fan capacitor needs replacement');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(await screen.findByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      const postCall = apiMock().post.mock.calls.find(([u]) => u === '/bookings');
      expect(postCall).toBeTruthy();
      expect(postCall[1]).toMatchObject({
        serviceId: 's-fan',
        providerId: 'p-ravi',
        timeSlot: '10:00 AM - 12:00 PM',
      });
    });
    expect(await screen.findByText(/once accepted, you will see the accepted status/i)).toBeInTheDocument();
  });

  it('does not render accepted booking requests or provider contacts on CustomerProfile', async () => {
    mockApi({
      'GET /users/me': customerUser,
      'GET /bookings': [
        {
          id: 'b-acc',
          bookingNumber: 'BK-777',
          status: 'ACCEPTED',
          bookingDate: '2026-12-12',
          timeSlot: '10:00 AM - 12:00 PM',
          service: services[0],
          provider: {
            ...providerA,
            user: {
              fullName: 'Ravi Sharma',
              mobile: '9811122233',
              phone: '9811122233',
              email: 'ravi.sharma@example.com',
            },
          },
        },
      ],
    });

    renderPage(<CustomerProfile />, { route: '/customer/profile', path: '/customer/profile' });

    await screen.findByLabelText(/full name/i);
    expect(screen.queryByText(/accepted booking requests/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Request Accepted')).not.toBeInTheDocument();
    expect(screen.queryByText('Provider Contact Details')).not.toBeInTheDocument();
  });

  it('opens professional Notification Center bell dropdown in DashboardLayout and navigates on click', async () => {
    mockApi({
      'GET /bookings': [],
      'GET /categories': [],
      'GET /services': [],
      'GET /notifications': {
        notifications: [
          {
            id: 'n-acc',
            title: 'Booking Request Accepted',
            message: 'Sharma Electricals accepted your Ceiling Fan Repair booking (#BK-777).',
            type: 'BOOKING',
            link: '/customer/bookings/b-acc',
            isRead: false,
            createdAt: '2026-12-01T10:00:00Z',
          },
        ],
        unreadCount: 1,
      },
      'GET /bookings/b-acc': {
        id: 'b-acc',
        bookingNumber: 'BK-777',
        status: 'ACCEPTED',
        service: services[0],
        provider: providerA,
      },
      'PATCH /notifications/n-acc/read': {},
    });

    const user = userEvent.setup();
    renderApp('/customer/dashboard');

    const bellBtn = await screen.findByRole('button', { name: /toggle notifications/i });
    await user.click(bellBtn);

    const dialog = await screen.findByRole('dialog', { name: /recent notifications/i });
    expect(dialog).toHaveTextContent('Booking Request Accepted');
    await user.click(screen.getByRole('button', { name: /booking request accepted/i }));

    await waitFor(() => expect(apiMock().patch).toHaveBeenCalledWith('/notifications/n-acc/read'));
  });

  it('automatically redirects provider to customer ratings when completing work and auto-opens rating modal', async () => {
    loginAs({
      id: 'u-prov',
      role: 'PROVIDER',
      email: 'prov@test.com',
      accountStatus: 'ACTIVE',
      providerProfile: { verificationStatus: 'APPROVED' },
    });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockApi({
      'GET /bookings': [
        {
          id: 'b-prog',
          bookingNumber: 'BK-888',
          status: 'IN_PROGRESS',
          bookingType: 'NORMAL',
          bookingDate: '2026-12-01',
          timeSlot: '10:00 AM - 12:00 PM',
          serviceAddress: 'MG Road',
          totalAmount: 349,
          problemDescription: 'Fix fan',
          service: { name: 'Ceiling Fan Repair' },
          customer: { fullName: 'Asha Verma' },
        },
      ],
      'PATCH /bookings/b-prog/complete': { id: 'b-prog', status: 'COMPLETED' },
    });

    const user = userEvent.setup();
    const { unmount } = renderPage(<ProviderBookings />, {
      route: '/provider/bookings',
      path: '/provider/bookings',
      extraRoutes: [['/provider/bookings/:id', <h1 key="rate">Rate redirect target</h1>]],
    });

    await user.click(await screen.findByRole('button', { name: /complete work/i }));
    await waitFor(() =>
      expect(apiMock().patch).toHaveBeenCalledWith('/bookings/b-prog/complete', { cashCollected: false })
    );
    expect(screen.getByTestId('location')).toHaveTextContent('/provider/bookings/b-prog?receivePayment=1');
    confirmSpy.mockRestore();
    unmount();

    mockApi({
      'GET /bookings/b-prog': {
        id: 'b-prog',
        bookingNumber: 'BK-888',
        status: 'COMPLETED',
        isPaid: false,
        paymentStatus: 'UNPAID',
        totalAmount: 349,
        bookingDate: '2026-12-01',
        timeSlot: '10:00 AM - 12:00 PM',
        serviceAddress: 'MG Road',
        problemDescription: 'Fix fan',
        service: { name: 'Ceiling Fan Repair' },
        customer: { fullName: 'Asha Verma' },
        providerReview: null,
      },
      'POST /bookings/b-prog/payment/receive': {
        id: 'b-prog',
        status: 'COMPLETED',
        isPaid: true,
        paymentStatus: 'PAID',
        paymentMethod: 'QR',
        collectionStatus: 'CONFIRMED',
      },
    });
    renderPage(<ProviderBookingDetails />, {
      route: '/provider/bookings/b-prog?receivePayment=1',
      path: '/provider/bookings/:id',
    });

    // All 4 payment options appear after completion
    expect(await screen.findByRole('radio', { name: /cash/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /upi/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /qr code/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /netbanking/i })).toBeInTheDocument();

    // Select QR Code, verify QR preview renders, and confirm payment
    await user.click(screen.getByRole('radio', { name: /qr code/i }));
    expect(screen.getByLabelText('Payment QR code')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/transaction reference/i), 'QR-UTR-991');
    await user.click(screen.getByRole('button', { name: /confirm qr code payment/i }));

    await waitFor(() =>
      expect(apiMock().post).toHaveBeenCalledWith('/bookings/b-prog/payment/receive', {
        paymentMethod: 'QR',
        transactionReference: 'QR-UTR-991',
      })
    );
    expect(await screen.findByText(/payment received/i)).toBeInTheDocument();
    expect(screen.getByText(/settled via qr code/i)).toBeInTheDocument();

    const rateModal = await screen.findByRole('dialog', { name: /rate customer: asha verma/i });
    expect(rateModal).toHaveTextContent(/service work is completed\. please rate your experience/i);
  });

  it('auto-opens Rate Your Provider form for customer when arriving with ?rate=1 after completion', async () => {
    mockApi({
      'GET /bookings/b-done': {
        id: 'b-done',
        bookingNumber: 'BK-555',
        status: 'COMPLETED',
        bookingDate: '2026-12-01',
        timeSlot: '10:00 AM - 12:00 PM',
        serviceAddress: 'MG Road',
        totalAmount: 349,
        service: services[0],
        provider: providerA,
        review: null,
      },
    });

    renderPage(<BookingDetails />, {
      route: '/customer/bookings/b-done?rate=1',
      path: '/customer/bookings/:id',
    });

    expect(await screen.findByRole('form', { name: /rate your provider/i })).toBeInTheDocument();
  });

  it('unwraps backend { bookings, pagination } envelope and shows ongoing & completed bookings in My Bookings', async () => {
    mockApi({
      'GET /bookings': {
        bookings: [
          {
            id: 'b-ongoing',
            bookingNumber: 'BK-201',
            status: 'IN_PROGRESS',
            bookingDate: '2026-12-01',
            timeSlot: '10:00 AM - 12:00 PM',
            serviceAddress: 'MG Road',
            totalAmount: 349,
            service: services[0],
            provider: providerA,
          },
          {
            id: 'b-finished',
            bookingNumber: 'BK-202',
            status: 'COMPLETED',
            bookingDate: '2026-11-30',
            timeSlot: '02:00 PM - 04:00 PM',
            serviceAddress: 'MG Road',
            totalAmount: 199,
            service: services[1],
            provider: providerB,
            review: null,
          },
        ],
        pagination: { page: 1, limit: 100, total: 2, pages: 1 },
      },
    });

    const user = userEvent.setup();
    renderPage(<CustomerBookings />, { route: '/customer/bookings', path: '/customer/bookings' });

    expect(await screen.findByText(/1 booking is currently in progress/i)).toBeInTheDocument();
    expect(screen.getByText(/1 ongoing\/active and 1 completed booking/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /view ongoing \(1\)/i }));
    expect(await screen.findByText('#BK-201')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /completed 1/i }));
    expect(await screen.findByText('#BK-202')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /rate provider/i })).toHaveAttribute(
      'href',
      '/customer/bookings/b-finished?rate=1'
    );
  });

  it('shows sleek LocationSyncBar in header instead of breadcrumb and opens location options popover', async () => {
    localStorage.setItem(
      'sevasetu_active_location',
      JSON.stringify({
        locality: 'Ajhai Khurd',
        city: 'Mathura',
        pincode: '281406',
        address: 'Ajhai Khurd, Chhata, Mathura, Uttar Pradesh, 281406, India',
        source: 'LIVE_GPS',
      })
    );
    mockApi({
      'GET /bookings': [],
      'GET /categories': [],
      'GET /services': [],
      'GET /users/location': {
        currentLocation: {
          locality: 'Ajhai Khurd',
          city: 'Mathura',
          pincode: '281406',
          address: 'Ajhai Khurd, Chhata, Mathura, Uttar Pradesh, 281406, India',
          source: 'LIVE_GPS',
        },
      },
    });

    const user = userEvent.setup();
    renderApp('/customer/dashboard');

    expect(await screen.findByText(/welcome back/i)).toBeInTheDocument();
    expect(screen.queryByText(/live gps synchronized/i)).not.toBeInTheDocument();

    const locTriggers = screen.getAllByRole('button', { name: /change service location/i });
    await user.click(locTriggers[0]);

    const popover = await screen.findByRole('dialog', { name: /service location options/i });
    expect(popover).toHaveTextContent('Ajhai Khurd, Mathura (281406)');
    expect(popover).toHaveTextContent(/use current gps location/i);
    expect(popover).toHaveTextContent(/change address manually/i);
  });

  it('removes Onboarding Setup from provider sidebar, asks it during verification, and allows editing in ProviderProfile', async () => {
    const approvedProvider = {
      id: 'u-prov-app',
      role: 'PROVIDER',
      email: 'prov@test.com',
      mobile: '9876543210',
      accountStatus: 'ACTIVE',
      providerProfile: { fullName: 'Ravi Sharma', verificationStatus: 'APPROVED' },
    };
    loginAs(approvedProvider);
    mockApi({
      'GET /auth/me': { user: approvedProvider },
      'GET /providers/profile/me': {
        fullName: 'Ravi Sharma',
        businessName: 'Sharma Electricals',
        primaryCategory: 'Electrician',
        experienceYears: 5,
        city: 'Mathura',
        area: 'Krishna Nagar',
        servicePincode: '281001',
        serviceRadiusKm: 10,
        skills: ['Wiring'],
        serviceAreas: [{ area: 'Dampier Nagar', pincode: '281001' }],
        bio: 'Certified technician',
        isAvailable: true,
        verificationStatus: 'APPROVED',
      },
      'GET /categories': categories,
      'GET /bookings': [],
      'GET /providers/earnings/my': { summary: { totalEarnings: 0 } },
      'PATCH /providers/profile/me': { ok: true },
      'PATCH /users/profile': { ok: true },
    });

    const user = userEvent.setup();
    const { unmount } = renderApp('/provider/onboarding');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/provider/profile'));
    expect(screen.queryByRole('link', { name: /onboarding setup/i })).not.toBeInTheDocument();

    expect(await screen.findByDisplayValue('Sharma Electricals')).toBeInTheDocument();
    const cityInput = screen.getByLabelText(/base city/i);
    await user.clear(cityInput);
    await user.type(cityInput, 'Agra');
    await user.click(screen.getByRole('button', { name: /update provider profile/i }));

    await waitFor(() =>
      expect(apiMock().patch).toHaveBeenCalledWith(
        '/providers/profile/me',
        expect.objectContaining({
          businessName: 'Sharma Electricals',
          city: 'Agra',
          servicePincode: '281001',
        })
      )
    );
    unmount();

    const newProvider = {
      id: 'u-prov-new',
      role: 'PROVIDER',
      email: 'newprov@test.com',
      fullName: 'Amit Kumar',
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
      'GET /providers/me': { fullName: 'Amit Kumar', city: '', servicePincode: '' },
      'GET /categories': categories,
      'PATCH /providers/me': { fullName: 'Amit Kumar', city: 'Mathura', servicePincode: '281001' },
    });

    renderPage(<ProviderVerification />, { route: '/provider/verification', path: '/provider/verification' });
    expect(await screen.findByText(/onboarding setup: profile, skills & service coverage/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/primary service category/i), 'Electrician');
    await user.type(screen.getByLabelText(/base city/i), 'Mathura');
    await user.type(screen.getByLabelText(/primary pin code/i), '281001');
    await user.click(screen.getByRole('button', { name: /save onboarding setup/i }));

    await waitFor(() =>
      expect(apiMock().patch).toHaveBeenCalledWith(
        '/providers/me',
        expect.objectContaining({
          primaryCategory: 'Electrician',
          city: 'Mathura',
          servicePincode: '281001',
        })
      )
    );
  });

  it('renders AdminComplaints list and message thread without missing-key warnings using /admin/complaints/:id', async () => {
    const adminUser = { id: 'admin-1', role: 'ADMIN', email: 'admin@test.com', accountStatus: 'ACTIVE' };
    loginAs(adminUser);
    const complaintRow = {
      _id: '6b00754972c012f68418c139',
      ticketNumber: 'CMP-101',
      title: 'Delayed Arrival',
      description: 'Technician came 90 min late',
      status: 'OPEN',
      category: 'LATE_ARRIVAL',
      createdAt: '2026-12-01T10:00:00Z',
      customerId: { fullName: 'Rajesh Kumar' },
      messages: [{ _id: 'm-1', senderRole: 'CUSTOMER', message: 'Technician came 90 min late', timestamp: '2026-12-01T10:00:00Z' }],
    };
    mockApi({
      'GET /auth/me': { user: adminUser },
      'GET /admin/complaints': [complaintRow],
      'GET /admin/complaints/6b00754972c012f68418c139': complaintRow,
    });

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage(<AdminComplaints />, { route: '/admin/complaints', path: '/admin/complaints' });

    const ticketBtn = await screen.findByRole('button', { name: /#cmp-101/i });
    await user.click(ticketBtn);

    expect(await screen.findByText(/#cmp-101 – delayed arrival/i)).toBeInTheDocument();
    expect(apiMock().get).toHaveBeenCalledWith('/admin/complaints/6b00754972c012f68418c139');
    expect(errSpy.mock.calls.flat().join(' ')).not.toMatch(/unique "key" prop/i);
    errSpy.mockRestore();
  });

  it('does not call /notifications when /auth/me fails 401 on stale token', async () => {
    loginAs();
    mockApi({
      'GET /auth/me': () => {
        const err = new Error('Unauthorized');
        err.status = 401;
        return Promise.reject(err);
      },
      'GET /notifications': () => {
        throw new Error('Should not call /notifications before /auth/me succeeds');
      },
    });

    renderApp('/login');
    await waitFor(() => expect(apiMock().get).toHaveBeenCalledWith('/auth/me'));
    const notifCalls = apiMock().get.mock.calls.filter(([u]) => u === '/notifications');
    expect(notifCalls).toHaveLength(0);
  });

  it('keeps Active Customers and Active & Verified Providers strictly separated in AdminUsers', async () => {
    const adminUser = { id: 'admin-1', role: 'ADMIN', email: 'admin@test.com', accountStatus: 'ACTIVE' };
    loginAs(adminUser);
    mockApi({
      'GET /auth/me': { user: adminUser },
      'GET /admin/users': [
        {
          id: 'cust-1',
          role: 'CUSTOMER',
          email: 'cust1@test.com',
          phone: '9000011111',
          isActive: true,
          isVerified: true,
          createdAt: '2026-12-01T10:00:00Z',
          customerProfile: { fullName: 'Rajesh Customer' },
        },
        {
          id: 'prov-user-leaked',
          role: 'PROVIDER',
          email: 'leaked@test.com',
          isActive: true,
          providerProfile: { fullName: 'Leaked Provider' },
        },
      ],
      'GET /admin/providers': [
        {
          id: 'prov-1',
          fullName: 'Ramesh Verified Pro',
          businessName: 'Sharma Electricals',
          primaryCategory: 'Electrician',
          experienceYears: 5,
          city: 'Mathura',
          ratingAverage: 4.9,
          ratingCount: 12,
          verificationStatus: 'APPROVED',
          user: {
            id: 'u-prov-1',
            email: 'ramesh@test.com',
            phone: '9876543210',
            accountStatus: 'ACTIVE',
          },
        },
        {
          id: 'prov-pending',
          fullName: 'Unverified Pending Pro',
          verificationStatus: 'PENDING',
          user: { id: 'u-prov-2', email: 'pending@test.com', accountStatus: 'ACTIVE' },
        },
      ],
    });

    const user = userEvent.setup();
    renderPage(<AdminUsers />, { route: '/admin/users', path: '/admin/users' });

    expect(await screen.findByText('Rajesh Customer')).toBeInTheDocument();
    expect(screen.queryByText('Leaked Provider')).not.toBeInTheDocument();
    expect(screen.queryByText('Ramesh Verified Pro')).not.toBeInTheDocument();
    expect(apiMock().get).toHaveBeenCalledWith('/admin/users', {
      params: { role: 'CUSTOMER', isActive: 'true' },
    });

    await user.click(screen.getByRole('button', { name: /active & verified providers/i }));

    expect(await screen.findByText('Ramesh Verified Pro')).toBeInTheDocument();
    expect(screen.queryByText('Rajesh Customer')).not.toBeInTheDocument();
    expect(screen.queryByText('Unverified Pending Pro')).not.toBeInTheDocument();
    expect(apiMock().get).toHaveBeenCalledWith('/admin/providers', {
      params: { verificationStatus: 'APPROVED', activeOnly: 'true' },
    });
  });

  it('shows separate Active Customers and Active & Verified Providers cards on AdminDashboard and filter in AdminProviders', async () => {
    const adminUser = { id: 'admin-1', role: 'ADMIN', email: 'admin@test.com', accountStatus: 'ACTIVE' };
    loginAs(adminUser);
    mockApi({
      'GET /auth/me': { user: adminUser },
      'GET /admin/dashboard': {
        totalCustomers: 12,
        activeCustomers: 9,
        totalProviders: 8,
        verifiedProviders: 5,
        activeVerifiedProviders: 5,
        pendingVerifications: 2,
        totalBookings: 20,
        completedBookings: 15,
        activeBookings: 3,
        totalRevenue: 15000,
        platformCommission: 1500,
        recentBookings: [],
      },
      'GET /admin/providers': [
        {
          id: 'prov-1',
          fullName: 'Suresh Verified',
          businessName: 'Suresh Plumbing',
          primaryCategory: 'Plumber',
          experienceYears: 4,
          ratingAverage: 4.8,
          ratingCount: 6,
          verificationStatus: 'APPROVED',
          user: { id: 'u-1', email: 'suresh@test.com', phone: '9111122222', accountStatus: 'ACTIVE' },
        },
      ],
    });

    const user = userEvent.setup();
    renderPage(<AdminDashboard />, { route: '/admin/dashboard', path: '/admin/dashboard' });

    const custLink = await screen.findByRole('link', { name: /open customers/i });
    const provLink = screen.getByRole('link', { name: /open providers/i });
    expect(custLink).toHaveAttribute('href', '/admin/users?tab=customers');
    expect(provLink).toHaveAttribute('href', '/admin/users?tab=providers');
    expect(screen.getByText(/9 active customers/i)).toBeInTheDocument();
    expect(screen.getByText(/5 approved active providers/i)).toBeInTheDocument();

    renderPage(<AdminProviders />, { route: '/admin/providers', path: '/admin/providers' });
    await user.click(await screen.findByRole('button', { name: /^active & verified$/i }));
    expect(apiMock().get).toHaveBeenCalledWith('/admin/providers', {
      params: { verificationStatus: 'APPROVED', activeOnly: 'true' },
    });
    expect(await screen.findByText('Suresh Verified')).toBeInTheDocument();
  });

  it('saves approved provider to Verified Providers tab and shows all document pictures in Admin side', async () => {
    const adminUser = { id: 'admin-1', role: 'ADMIN', email: 'admin@test.com', accountStatus: 'ACTIVE' };
    loginAs(adminUser);

    const providerDocs = [
      {
        id: 'd1',
        documentType: 'AADHAAR',
        documentNumber: '1234-5678',
        frontImageUrl: '/uploads/public/aadhaar-front.jpg',
        backImageUrl: '/uploads/public/aadhaar-back.jpg',
        status: 'APPROVED',
      },
      {
        id: 'd2',
        documentType: 'PAN',
        documentNumber: 'ABCDE1234F',
        frontImageUrl: '/uploads/public/pan-front.jpg',
        status: 'APPROVED',
      },
      {
        id: 'd3',
        documentType: 'ELECTRICIAN_LICENSE',
        documentNumber: 'LIC-01',
        frontImageUrl: '/uploads/public/lic-front.jpg',
        status: 'APPROVED',
      },
    ];

    const approvedProviderPayload = {
      id: 'prov-99',
      fullName: 'Mohan Verified',
      businessName: 'Mohan Electricals',
      primaryCategory: 'Electrician',
      experienceYears: 6,
      city: 'Mathura',
      verificationStatus: 'APPROVED',
      verifiedAt: '2026-12-01T12:00:00Z',
      avatarUrl: '/uploads/public/mohan-photo.jpg',
      user: { id: 'u-99', email: 'mohan@test.com', phone: '9876500001', accountStatus: 'ACTIVE' },
      documents: providerDocs,
    };

    mockApi({
      'GET /auth/me': { user: adminUser },
      'GET /admin/verifications': {
        providers: [
          {
            ...approvedProviderPayload,
            verificationStatus: 'PENDING_REVIEW',
          },
        ],
        shops: [],
      },
      'POST /admin/providers/:id/approve': approvedProviderPayload,
      'GET /admin/providers': [approvedProviderPayload],
    });

    const user = userEvent.setup();
    renderPage(<AdminVerifications />, { route: '/admin/verifications', path: '/admin/verifications' });

    const approveBtn = await screen.findByRole('button', { name: /approve & activate provider/i });
    await user.click(approveBtn);

    expect(
      await screen.findByText(/verified and saved to verified providers with all document pictures/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /view verified providers/i }));

    expect(await screen.findByText('Mohan Verified')).toBeInTheDocument();
    expect(screen.getByAltText('AADHAAR front')).toHaveAttribute('src', '/uploads/public/aadhaar-front.jpg');
    expect(screen.getByAltText('AADHAAR back')).toHaveAttribute('src', '/uploads/public/aadhaar-back.jpg');
    expect(screen.getByAltText('PAN front')).toHaveAttribute('src', '/uploads/public/pan-front.jpg');
    expect(screen.getByAltText('ELECTRICIAN_LICENSE front')).toHaveAttribute('src', '/uploads/public/lic-front.jpg');

    // Open full document viewer modal from AdminProviders
    renderPage(<AdminProviders />, { route: '/admin/providers', path: '/admin/providers' });
    await user.click(await screen.findByRole('button', { name: /view all documents \(3\)/i }));
    const modal = await screen.findByRole('dialog', { name: /verification documents for mohan verified/i });
    expect(modal).toBeInTheDocument();
    expect(screen.getByAltText('Mohan Verified original photo')).toHaveAttribute(
      'src',
      '/uploads/public/mohan-photo.jpg'
    );
  });

  it('removes Shop Management from admin sidebar and removes /admin/shops route', async () => {
    const adminUser = { id: 'admin-1', role: 'ADMIN', email: 'admin@test.com', accountStatus: 'ACTIVE' };
    loginAs(adminUser);
    mockApi({
      'GET /auth/me': { user: adminUser },
      'GET /admin/dashboard': {
        totalCustomers: 0,
        activeCustomers: 0,
        totalProviders: 0,
        verifiedProviders: 0,
        activeVerifiedProviders: 0,
        pendingVerifications: 0,
        totalBookings: 0,
        completedBookings: 0,
        activeBookings: 0,
        totalRevenue: 0,
        platformCommission: 0,
        recentBookings: [],
      },
    });

    renderApp('/admin/dashboard');
    expect(await screen.findByText(/admin control center/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /shop management/i })).not.toBeInTheDocument();
  });
});
