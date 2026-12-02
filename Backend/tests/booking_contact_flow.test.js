import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  AuditLog,
  Booking,
  Complaint,
  CustomerProfile,
  Notification,
  Payment,
  PlatformSetting,
  ProviderProfile,
  ProviderService,
  Service,
  ShopProfile,
  SlotReservation,
  User,
} from '../src/models/index.js';
import { getServiceByIdOrSlug } from '../src/modules/services/services.controller.js';
import {
  createBooking,
  getBookings,
  acceptBooking,
  completeBooking,
  receiveBookingPayment,
} from '../src/modules/bookings/bookings.controller.js';
import { getComplaintById } from '../src/modules/complaints/complaints.controller.js';
import {
  approveProvider,
  getDashboardStats,
  getProviders,
} from '../src/modules/admin/admin.controller.js';
import adminRoutes from '../src/modules/admin/admin.routes.js';

function createRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function mockChain(result) {
  const chain = {
    select: () => chain,
    populate: () => chain,
    sort: () => chain,
    limit: () => chain,
    skip: () => chain,
    lean: async () => result,
    exec: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

describe('Service Booking & Accepted Provider Contact Disclosure', () => {
  beforeEach(() => mock.restoreAll());

  it('getServiceByIdOrSlug maps ps.provider without leaking provider email/mobile publicly', async () => {
    const sid = new mongoose.Types.ObjectId();
    const pid = new mongoose.Types.ObjectId();
    const uid = new mongoose.Types.ObjectId();

    mock.method(Service, 'findById', () =>
      mockChain({
        _id: sid,
        name: 'Ceiling Fan Repair',
        basePrice: 349,
        categoryId: { _id: new mongoose.Types.ObjectId(), name: 'Electrician' },
      })
    );
    mock.method(ProviderService, 'find', () =>
      mockChain([
        {
          _id: new mongoose.Types.ObjectId(),
          serviceId: sid,
          fixedPrice: 399,
          providerId: {
            _id: pid,
            fullName: 'Ravi Sharma',
            businessName: 'Sharma Electricals',
            verificationStatus: 'APPROVED',
            userId: { _id: uid, fullName: 'Ravi Sharma', accountStatus: 'ACTIVE' },
          },
        },
      ])
    );

    const req = { params: { id: sid.toString() } };
    const res = createRes();
    await getServiceByIdOrSlug(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.providerServices.length, 1);
    const ps = res.body.data.providerServices[0];
    assert.equal(ps.provider.id, pid.toString());
    assert.equal(ps.customPrice, 399);
    assert.equal(ps.provider.user.email, undefined);
    assert.equal(ps.provider.user.mobile, undefined);
  });

  it('createBooking notifies provider User._id (not ProviderProfile._id) when customer books a provider', async () => {
    const customerUserId = new mongoose.Types.ObjectId();
    const customerProfileId = new mongoose.Types.ObjectId();
    const providerUserId = new mongoose.Types.ObjectId();
    const providerProfileId = new mongoose.Types.ObjectId();
    const serviceId = new mongoose.Types.ObjectId();
    const bookingId = new mongoose.Types.ObjectId();

    mock.method(CustomerProfile, 'findOne', async () => ({
      _id: customerProfileId,
      userId: customerUserId,
      fullName: 'Asha',
      phone: '9876543210',
    }));
    mock.method(Service, 'findById', async () => ({
      _id: serviceId,
      name: 'Fan Repair',
      basePrice: 349,
      toObject() {
        return { _id: serviceId, name: 'Fan Repair', basePrice: 349 };
      },
    }));
    mock.method(ProviderProfile, 'findById', async () => ({
      _id: providerProfileId,
      userId: providerUserId,
      fullName: 'Ravi',
      businessName: 'Sharma Electricals',
      verificationStatus: 'APPROVED',
      isAvailable: true,
    }));
    mock.method(Booking, 'findOne', async () => null);
    mock.method(SlotReservation, 'create', async () => ({ _id: new mongoose.Types.ObjectId() }));
    mock.method(SlotReservation, 'findOneAndUpdate', async () => ({}));
    mock.method(Booking, 'create', async (doc) => ({
      ...doc,
      _id: bookingId,
      toObject() {
        return { ...doc, _id: bookingId };
      },
    }));

    const sentNotifs = [];
    mock.method(Notification, 'create', async (payload) => {
      sentNotifs.push(payload);
      return payload;
    });

    const req = {
      user: { id: customerUserId.toString(), role: 'CUSTOMER', fullName: 'Asha' },
      body: {
        serviceId: serviceId.toString(),
        providerId: providerProfileId.toString(),
        problemDescription: 'Fan speed is very slow',
        bookingDate: '2026-12-15',
        timeSlot: '10:00 AM - 12:00 PM',
        serviceAddress: 'MG Road, Mumbai',
        addressPincode: '400053',
      },
    };
    const res = createRes();
    await createBooking(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 201);
    assert.equal(sentNotifs.length, 1);
    assert.equal(sentNotifs[0].userId.toString(), providerUserId.toString());
  });

  it('getBookings hides provider contact when PENDING and reveals mobile/phone/email when ACCEPTED', async () => {
    const customerUserId = new mongoose.Types.ObjectId();
    const customerProfileId = new mongoose.Types.ObjectId();
    const providerId = new mongoose.Types.ObjectId();
    const providerUserId = new mongoose.Types.ObjectId();

    mock.method(CustomerProfile, 'findOne', async () => ({ _id: customerProfileId, userId: customerUserId }));
    mock.method(Booking, 'countDocuments', async () => 2);
    mock.method(Booking, 'find', () =>
      mockChain([
        {
          _id: new mongoose.Types.ObjectId(),
          bookingNumber: 'BK-1',
          status: 'PENDING',
          serviceId: { _id: new mongoose.Types.ObjectId(), name: 'Fan Repair' },
          providerId: {
            _id: providerId,
            fullName: 'Ravi',
            userId: {
              _id: providerUserId,
              fullName: 'Ravi',
              email: 'ravi@example.com',
              mobile: '9811122233',
              accountStatus: 'ACTIVE',
            },
          },
          customerId: { _id: customerProfileId, userId: { _id: customerUserId, fullName: 'Asha', mobile: '9999999999' } },
        },
        {
          _id: new mongoose.Types.ObjectId(),
          bookingNumber: 'BK-2',
          status: 'ACCEPTED',
          serviceId: { _id: new mongoose.Types.ObjectId(), name: 'Tap Fix' },
          providerId: {
            _id: providerId,
            fullName: 'Ravi',
            userId: {
              _id: providerUserId,
              fullName: 'Ravi',
              email: 'ravi@example.com',
              mobile: '9811122233',
              accountStatus: 'ACTIVE',
            },
          },
          customerId: { _id: customerProfileId, userId: { _id: customerUserId, fullName: 'Asha', mobile: '9999999999' } },
        },
      ])
    );

    const req = { user: { id: customerUserId.toString(), role: 'CUSTOMER' }, query: {} };
    const res = createRes();
    await getBookings(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    const [pendingBooking, acceptedBooking] = res.body.data.bookings;

    assert.equal(pendingBooking.provider.user.phone, undefined);
    assert.equal(pendingBooking.provider.user.mobile, undefined);
    assert.equal(pendingBooking.provider.user.email, undefined);

    assert.equal(acceptedBooking.provider.user.phone, '9811122233');
    assert.equal(acceptedBooking.provider.user.mobile, '9811122233');
    assert.equal(acceptedBooking.provider.user.email, 'ravi@example.com');
  });

  it('acceptBooking notifies customer with provider/service details and completeBooking sends rating link (?rate=1)', async () => {
    const customerUserId = new mongoose.Types.ObjectId();
    const providerUserId = new mongoose.Types.ObjectId();
    const providerId = new mongoose.Types.ObjectId();
    const bookingId = new mongoose.Types.ObjectId();

    const bookingDoc = {
      _id: bookingId,
      bookingNumber: 'BK-500',
      status: 'PENDING',
      bookingStatus: 'PENDING',
      bookingDate: new Date('2026-12-20'),
      timeSlot: '10:00 AM - 12:00 PM',
      totalAmount: 349,
      providerId,
      serviceId: new mongoose.Types.ObjectId(),
      serviceSnapshot: { name: 'Ceiling Fan Repair' },
      customerId: { _id: new mongoose.Types.ObjectId(), userId: { _id: customerUserId, fullName: 'Asha' } },
      statusHistory: [],
      collectionHistory: [],
      async save() {
        return this;
      },
    };

    const providerDoc = {
      _id: providerId,
      userId: providerUserId,
      fullName: 'Ravi Sharma',
      businessName: 'Sharma Electricals',
      verificationStatus: 'APPROVED',
      completedJobsCount: 0,
      async save() {
        return this;
      },
    };

    mock.method(ProviderProfile, 'findOne', async () => providerDoc);
    mock.method(Booking, 'findById', () => mockChain(bookingDoc));
    mock.method(Booking, 'findOne', async () => null);

    const notifications = [];
    mock.method(Notification, 'create', async (payload) => {
      notifications.push(payload);
      return payload;
    });

    const acceptRes = createRes();
    await acceptBooking(
      { params: { id: bookingId.toString() }, user: { id: providerUserId.toString(), role: 'PROVIDER', accountStatus: 'ACTIVE' } },
      acceptRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(acceptRes.statusCode, 200);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].userId.toString(), customerUserId.toString());
    assert.equal(notifications[0].title, 'Booking Request Accepted');
    assert.match(notifications[0].message, /Sharma Electricals/);
    assert.equal(notifications[0].link, `/customer/bookings/${bookingId}`);

    const completeRes = createRes();
    await completeBooking(
      {
        params: { id: bookingId.toString() },
        user: { id: providerUserId.toString(), role: 'PROVIDER', accountStatus: 'ACTIVE' },
        body: {},
      },
      completeRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(completeRes.statusCode, 200);
    assert.equal(notifications.length, 2);
    assert.equal(notifications[1].userId.toString(), customerUserId.toString());
    assert.equal(notifications[1].link, `/customer/bookings/${bookingId}?rate=1`);
  });

  it('registers GET /complaints/:id on adminRoutes and serializes message ids cleanly', async () => {
    const hasAdminComplaintGetRoute = adminRoutes.stack.some(
      (layer) => layer.route?.path === '/complaints/:id' && layer.route?.methods?.get
    );
    assert.equal(hasAdminComplaintGetRoute, true);

    const cid = new mongoose.Types.ObjectId();
    const mid = new mongoose.Types.ObjectId();
    mock.method(Complaint, 'findOne', () =>
      mockChain({
        _id: cid,
        ticketNumber: 'CMP-101',
        title: 'Delayed Arrival',
        description: 'Late by 1 hour',
        status: 'OPEN',
        customerId: { _id: new mongoose.Types.ObjectId(), fullName: 'Rajesh Kumar' },
        messages: [{ _id: mid, senderRole: 'CUSTOMER', message: 'Late by 1 hour', timestamp: new Date() }],
      })
    );

    const res = createRes();
    await getComplaintById(
      { params: { id: cid.toString() }, user: { id: new mongoose.Types.ObjectId().toString(), role: 'ADMIN' } },
      res,
      (err) => {
        throw err;
      }
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.id, cid.toString());
    assert.equal(res.body.data.subject, 'Delayed Arrival');
    assert.equal(res.body.data.messages[0].id, mid.toString());
  });

  it('getDashboardStats separates activeCustomers and activeVerifiedProviders and getProviders supports activeOnly=true', async () => {
    const activeProvUserId = new mongoose.Types.ObjectId();

    mock.method(User, 'find', (query) => {
      if (query?.role === 'PROVIDER' && query?.accountStatus === 'ACTIVE') {
        return mockChain([{ _id: activeProvUserId }]);
      }
      return mockChain([]);
    });

    mock.method(User, 'countDocuments', async (query) => {
      if (query?.role === 'CUSTOMER' && query?.accountStatus === 'ACTIVE') return 7;
      if (query?.role === 'CUSTOMER') return 9;
      return 0;
    });

    const providerCountQueries = [];
    mock.method(ProviderProfile, 'countDocuments', async (query = {}) => {
      providerCountQueries.push(query);
      if (query.verificationStatus === 'APPROVED' && query.userId?.$in) return 4;
      if (query.verificationStatus) return 2;
      return 6;
    });

    mock.method(ShopProfile, 'countDocuments', async () => 1);
    mock.method(Booking, 'countDocuments', async () => 5);
    mock.method(Booking, 'find', () => mockChain([]));
    mock.method(Complaint, 'countDocuments', async () => 0);
    mock.method(PlatformSetting, 'findOne', async () => ({ key: 'platformCommissionPct', value: '10' }));

    const statsRes = createRes();
    await getDashboardStats(
      { user: { id: 'admin-1', role: 'ADMIN' } },
      statsRes,
      (err) => {
        throw err;
      }
    );

    assert.equal(statsRes.statusCode, 200);
    assert.equal(statsRes.body.data.activeCustomers, 7);
    assert.equal(statsRes.body.data.totalCustomers, 9);
    assert.equal(statsRes.body.data.activeVerifiedProviders, 4);
    assert.equal(statsRes.body.data.verifiedProviders, 4);

    const activeApprovedQuery = providerCountQueries.find((q) => q.verificationStatus === 'APPROVED');
    assert.deepEqual(
      activeApprovedQuery.userId.$in.map((id) => id.toString()),
      [activeProvUserId.toString()]
    );

    let capturedProviderFilter = null;
    mock.method(ProviderProfile, 'find', (filter) => {
      capturedProviderFilter = filter;
      return mockChain([
        {
          _id: new mongoose.Types.ObjectId(),
          fullName: 'Ramesh Sharma',
          verificationStatus: 'APPROVED',
          userId: {
            _id: activeProvUserId,
            fullName: 'Ramesh Sharma',
            email: 'ramesh@test.com',
            mobile: '9876543210',
            accountStatus: 'ACTIVE',
          },
        },
      ]);
    });

    const provRes = createRes();
    await getProviders(
      { query: { verificationStatus: 'APPROVED', activeOnly: 'true' } },
      provRes,
      (err) => {
        throw err;
      }
    );

    assert.equal(provRes.statusCode, 200);
    assert.equal(capturedProviderFilter.verificationStatus, 'APPROVED');
    assert.deepEqual(
      capturedProviderFilter.userId.$in.map((id) => id.toString()),
      [activeProvUserId.toString()]
    );
    assert.equal(provRes.body.data[0].user.phone, '9876543210');
    assert.equal(provRes.body.data[0].user.accountStatus, 'ACTIVE');
  });

  it('approveProvider saves provider to verified providers with profile avatarUrl and all document pictures intact', async () => {
    const provId = new mongoose.Types.ObjectId();
    const provUserId = new mongoose.Types.ObjectId();
    const docs = [
      {
        _id: new mongoose.Types.ObjectId(),
        documentType: 'AADHAAR',
        documentNumber: '1234-5678-9012',
        frontImageUrl: '/uploads/public/aadhaar-front.jpg',
        backImageUrl: '/uploads/public/aadhaar-back.jpg',
        status: 'APPROVED',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        documentType: 'PAN',
        documentNumber: 'ABCDE1234F',
        frontImageUrl: '/uploads/public/pan-front.jpg',
        status: 'APPROVED',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        documentType: 'ELECTRICIAN_LICENSE',
        documentNumber: 'LIC-998',
        fileUrl: '/uploads/public/license.jpg',
        status: 'APPROVED',
      },
    ];

    const existingDoc = {
      _id: provId,
      fullName: 'Ramesh Sharma',
      avatarUrl: null,
      userId: {
        _id: provUserId,
        email: 'ramesh@test.com',
        mobile: '9876543210',
        avatarUrl: '/uploads/public/ramesh-selfie.jpg',
        accountStatus: 'PENDING_VERIFICATION',
      },
      documents: docs,
    };

    mock.method(ProviderProfile, 'findById', () => mockChain(existingDoc));

    let capturedUpdate = null;
    mock.method(ProviderProfile, 'findByIdAndUpdate', (_id, update) => {
      capturedUpdate = update;
      return mockChain({
        ...existingDoc,
        verificationStatus: 'APPROVED',
        avatarUrl: update.$set.avatarUrl,
        verifiedAt: update.$set.verifiedAt,
        userId: { ...existingDoc.userId, accountStatus: 'ACTIVE' },
      });
    });

    mock.method(User, 'findByIdAndUpdate', async () => ({ _id: provUserId, accountStatus: 'ACTIVE' }));
    mock.method(Notification, 'create', async (payload) => payload);
    mock.method(AuditLog, 'create', async (payload) => payload);

    const res = createRes();
    await approveProvider(
      {
        params: { id: provId.toString() },
        body: { notes: 'All documents verified' },
        user: { _id: new mongoose.Types.ObjectId(), role: 'ADMIN' },
      },
      res,
      (err) => {
        throw err;
      }
    );

    assert.equal(res.statusCode, 200);
    assert.equal(capturedUpdate.$set.verificationStatus, 'APPROVED');
    assert.equal(capturedUpdate.$set.avatarUrl, '/uploads/public/ramesh-selfie.jpg');
    assert.equal(res.body.data.verificationStatus, 'APPROVED');
    assert.equal(res.body.data.avatarUrl, '/uploads/public/ramesh-selfie.jpg');
    assert.equal(res.body.data.documents.length, 3);
    assert.equal(res.body.data.documents[0].frontImageUrl, '/uploads/public/aadhaar-front.jpg');
    assert.equal(res.body.data.documents[0].backImageUrl, '/uploads/public/aadhaar-back.jpg');
    assert.equal(res.body.data.documents[2].frontImageUrl, '/uploads/public/license.jpg');
  });

  it('receiveBookingPayment requires COMPLETED status, validates paymentMethod, and records Cash/UPI/QR/Netbanking payment', async () => {
    const providerUserId = new mongoose.Types.ObjectId();
    const customerUserId = new mongoose.Types.ObjectId();
    const providerId = new mongoose.Types.ObjectId();
    const bookingId = new mongoose.Types.ObjectId();

    const providerDoc = { _id: providerId, userId: providerUserId };
    const bookingDoc = {
      _id: bookingId,
      bookingNumber: 'BK-PAY-1',
      status: 'IN_PROGRESS',
      totalAmount: 500,
      providerId,
      customerId: { _id: new mongoose.Types.ObjectId(), userId: { _id: customerUserId, fullName: 'Asha' } },
      isPaid: false,
      paymentStatus: 'UNPAID',
      collectionStatus: 'UNPAID',
      collectionHistory: [],
      async save() {
        return this;
      },
    };

    mock.method(ProviderProfile, 'findOne', async () => providerDoc);
    mock.method(Booking, 'findById', () => mockChain(bookingDoc));

    let capturedPaymentUpdate = null;
    mock.method(Payment, 'findOneAndUpdate', async (_filter, update) => {
      capturedPaymentUpdate = update;
      return update;
    });

    const notifications = [];
    mock.method(Notification, 'create', async (payload) => {
      notifications.push(payload);
      return payload;
    });

    // 1. Invalid payment method rejected
    const badMethodRes = createRes();
    await receiveBookingPayment(
      {
        params: { id: bookingId.toString() },
        user: { id: providerUserId.toString(), role: 'PROVIDER' },
        body: { paymentMethod: 'CRYPTO' },
      },
      badMethodRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(badMethodRes.statusCode, 400);

    // 2. Non-completed booking rejected
    const incompleteRes = createRes();
    await receiveBookingPayment(
      {
        params: { id: bookingId.toString() },
        user: { id: providerUserId.toString(), role: 'PROVIDER' },
        body: { paymentMethod: 'UPI' },
      },
      incompleteRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(incompleteRes.statusCode, 400);
    assert.match(incompleteRes.body.message, /after work is completed/i);

    // 3. Completed booking accepts UPI payment with reference
    bookingDoc.status = 'COMPLETED';
    const okRes = createRes();
    await receiveBookingPayment(
      {
        params: { id: bookingId.toString() },
        user: { id: providerUserId.toString(), role: 'PROVIDER' },
        body: { paymentMethod: 'UPI', transactionReference: 'UTR123456' },
      },
      okRes,
      (err) => {
        throw err;
      }
    );

    assert.equal(okRes.statusCode, 200);
    assert.equal(bookingDoc.paymentMethod, 'UPI');
    assert.equal(bookingDoc.paymentStatus, 'PAID');
    assert.equal(bookingDoc.isPaid, true);
    assert.equal(bookingDoc.collectionStatus, 'CONFIRMED');
    assert.equal(capturedPaymentUpdate.paymentMethod, 'UPI');
    assert.equal(capturedPaymentUpdate.status, 'PAID');
    assert.match(capturedPaymentUpdate.notes, /UTR123456/);
    assert.equal(notifications.length, 1);
    assert.match(notifications[0].message, /UPI/);

    // 4. Already paid booking prevents duplicate receive
    const dupRes = createRes();
    await receiveBookingPayment(
      {
        params: { id: bookingId.toString() },
        user: { id: providerUserId.toString(), role: 'PROVIDER' },
        body: { paymentMethod: 'QR' },
      },
      dupRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(dupRes.statusCode, 400);
  });
});
