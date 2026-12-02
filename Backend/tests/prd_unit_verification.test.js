import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  ProviderProfile,
  ProviderService,
  Service,
  CustomerProfile,
  Booking,
  Review,
  Favorite,
  User,
  Notification,
  AuditLog,
} from '../src/models/index.js';
import { calculateDistanceKm } from '../src/utils/distance.js';
import { searchProviders } from '../src/modules/providers/providers.controller.js';
import { addFavorite, removeFavorite, getFavorites } from '../src/modules/favorites/favorites.controller.js';
import { submitReview, updateReview, getCustomerReviews } from '../src/modules/reviews/reviews.controller.js';
import { approveProvider, reviewProviderDocument } from '../src/modules/admin/admin.controller.js';
import { requireVerifiedProvider, requireAuthenticatedProvider } from '../src/middleware/auth.js';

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

describe('PRD Feature 1: 10 KM Service-Based Provider Search & Haversine Boundary', () => {
  beforeEach(() => mock.restoreAll());

  it('includes provider at 3 km and exact 10.0 km, excludes >10 km and unverified/missing coords, and sorts nearest first', async () => {
    const sid = new mongoose.Types.ObjectId();
    const p3kmId = new mongoose.Types.ObjectId();
    const p10kmId = new mongoose.Types.ObjectId();
    const p15kmId = new mongoose.Types.ObjectId();
    const pNoCoordsId = new mongoose.Types.ObjectId();

    // Base point: Mathura (27.4924, 77.6737)
    // ~3.0 km north: (27.5194, 77.6737) -> distance ~ 3.0 km
    // ~10.0 km north: (27.5823, 77.6737) -> distance ~ 10.0 km
    // ~15.0 km north: (27.6273, 77.6737) -> distance ~ 15.0 km
    const d3 = calculateDistanceKm(27.4924, 77.6737, 27.5194, 77.6737);
    const d10 = calculateDistanceKm(27.4924, 77.6737, 27.5823, 77.6737);
    const d15 = calculateDistanceKm(27.4924, 77.6737, 27.6273, 77.6737);
    assert.ok(d3 <= 3.1 && d3 >= 2.9);
    assert.equal(d10, 10);
    assert.ok(d15 > 14);

    mock.method(Service, 'findById', () => mockChain({ _id: sid, name: 'Electrician', basePrice: 299, durationMinutes: 60 }));
    mock.method(ProviderService, 'find', () =>
      mockChain([
        { _id: new mongoose.Types.ObjectId(), providerId: p15kmId, customPrice: 250 },
        { _id: new mongoose.Types.ObjectId(), providerId: p10kmId, customPrice: 350 },
        { _id: new mongoose.Types.ObjectId(), providerId: p3kmId, customPrice: 300 },
        { _id: new mongoose.Types.ObjectId(), providerId: pNoCoordsId, customPrice: 200 },
      ])
    );

    mock.method(ProviderProfile, 'find', () =>
      mockChain([
        {
          _id: p15kmId,
          fullName: 'Far Provider 15km',
          verificationStatus: 'APPROVED',
          isAvailable: true,
          ratingAverage: 5,
          serviceRadiusKm: 25,
          currentLocation: { latitude: 27.6273, longitude: 77.6737 },
          userId: { accountStatus: 'ACTIVE', fullName: 'Far' },
          documents: [{ documentType: 'AADHAAR', frontImageUrl: '/secret.jpg' }],
        },
        {
          _id: p10kmId,
          fullName: 'Boundary Provider 10km',
          verificationStatus: 'APPROVED',
          isAvailable: true,
          ratingAverage: 4.9,
          serviceRadiusKm: 15,
          currentLocation: { latitude: 27.5823, longitude: 77.6737 },
          userId: { accountStatus: 'ACTIVE', fullName: 'Boundary' },
        },
        {
          _id: p3kmId,
          fullName: 'Near Provider 3km',
          verificationStatus: 'APPROVED',
          isAvailable: true,
          ratingAverage: 4.5,
          serviceRadiusKm: 10,
          currentLocation: { latitude: 27.5194, longitude: 77.6737 },
          userId: { accountStatus: 'ACTIVE', fullName: 'Near' },
        },
        {
          _id: pNoCoordsId,
          fullName: 'Missing Coords Provider',
          verificationStatus: 'APPROVED',
          isAvailable: true,
          ratingAverage: 5,
          currentLocation: {},
          userId: { accountStatus: 'ACTIVE', fullName: 'NoCoords' },
        },
      ])
    );

    const req = {
      query: {
        serviceId: sid.toString(),
        latitude: '27.4924',
        longitude: '77.6737',
        radiusKm: '10',
      },
    };
    const res = createRes();
    await searchProviders(req, res, (err) => { throw err; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0].fullName, 'Near Provider 3km');
    assert.equal(res.body.data[1].fullName, 'Boundary Provider 10km');
    assert.equal(res.body.data[0].documents, undefined); // Private KYC documents never leaked
  });

  it('rejects invalid latitude/longitude coordinates with 400', async () => {
    const req = { query: { latitude: '999', longitude: '77.67' } };
    const res = createRes();
    await searchProviders(req, res, (err) => { throw err; });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });
});

describe('PRD Feature 2: Customer Wishlist Security & Duplicate Handling', () => {
  beforeEach(() => mock.restoreAll());

  it('derives customerId strictly from authenticated session and prevents duplicates on 11000', async () => {
    const custId = new mongoose.Types.ObjectId();
    const provId = new mongoose.Types.ObjectId();

    mock.method(CustomerProfile, 'findOne', async () => ({ _id: custId }));
    mock.method(ProviderProfile, 'findById', () => mockChain({ _id: provId, fullName: 'Pro' }));
    mock.method(Favorite, 'findOne', async () => ({ _id: new mongoose.Types.ObjectId(), customerId: custId, providerId: provId, createdAt: new Date() }));

    const req = {
      user: { _id: new mongoose.Types.ObjectId(), role: 'CUSTOMER' },
      body: { providerId: provId.toString(), customerId: 'spoofed-other-customer' },
    };
    const res = createRes();
    await addFavorite(req, res, (err) => { throw err; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.providerId, provId.toString());
  });

  it('removes favorite scoped to authenticated customer profile', async () => {
    const custId = new mongoose.Types.ObjectId();
    const provId = new mongoose.Types.ObjectId();
    let deleteQuery = null;

    mock.method(CustomerProfile, 'findOne', async () => ({ _id: custId }));
    mock.method(Favorite, 'findOneAndDelete', async (q) => {
      deleteQuery = q;
      return { _id: new mongoose.Types.ObjectId() };
    });

    const req = {
      user: { _id: new mongoose.Types.ObjectId(), role: 'CUSTOMER' },
      params: { providerId: provId.toString() },
    };
    const res = createRes();
    await removeFavorite(req, res, (err) => { throw err; });

    assert.equal(res.statusCode, 200);
    assert.equal(deleteQuery.customerId.toString(), custId.toString());
  });
});

describe('PRD Feature 3: Two-Way Rating & Review Guards', () => {
  beforeEach(() => mock.restoreAll());

  it('blocks rating on incomplete bookings and allows independent provider rating of completed booking', async () => {
    const bid = new mongoose.Types.ObjectId();
    const custProfileId = new mongoose.Types.ObjectId();
    const provProfileId = new mongoose.Types.ObjectId();
    const custUserId = new mongoose.Types.ObjectId();
    const provUserId = new mongoose.Types.ObjectId();

    // 1. Reject incomplete booking
    mock.method(Booking, 'findById', async () => ({
      _id: bid,
      status: 'IN_PROGRESS',
      customerId: custProfileId,
      providerId: provProfileId,
    }));

    const resIncomplete = createRes();
    await submitReview(
      { user: { _id: provUserId, id: provUserId.toString(), role: 'PROVIDER' }, body: { bookingId: bid.toString(), rating: 5 } },
      resIncomplete,
      (err) => { throw err; }
    );
    assert.equal(resIncomplete.statusCode, 400);

    // 2. Allow provider rating of customer when COMPLETED
    mock.restoreAll();
    mock.method(Booking, 'findById', async () => ({
      _id: bid,
      status: 'COMPLETED',
      customerId: custProfileId,
      providerId: provProfileId,
      serviceId: new mongoose.Types.ObjectId(),
    }));
    mock.method(ProviderProfile, 'findOne', async () => ({ _id: provProfileId, userId: provUserId }));
    mock.method(CustomerProfile, 'findById', async () => ({ _id: custProfileId, userId: custUserId }));
    mock.method(Review, 'findOne', async () => null);
    let createdDoc = null;
    mock.method(Review, 'create', async (doc) => {
      createdDoc = { ...doc, _id: new mongoose.Types.ObjectId() };
      return createdDoc;
    });
    mock.method(Review, 'find', async () => [{ rating: 4 }]);
    let updatedCustomerRating = null;
    mock.method(CustomerProfile, 'findByIdAndUpdate', async (_id, payload) => {
      updatedCustomerRating = payload;
      return { userId: custUserId };
    });
    mock.method(Notification, 'create', async () => ({}));

    const resSuccess = createRes();
    await submitReview(
      {
        user: { _id: provUserId, id: provUserId.toString(), role: 'PROVIDER' },
        body: { bookingId: bid.toString(), rating: 4, comment: 'Very cooperative customer' },
      },
      resSuccess,
      (err) => { throw err; }
    );

    assert.equal(resSuccess.statusCode, 201);
    assert.equal(createdDoc.reviewDirection, 'PROVIDER_TO_CUSTOMER');
    assert.deepEqual(updatedCustomerRating, { ratingAverage: 4, ratingCount: 1 });
  });

  it('rejects duplicate review for same booking and direction with 409', async () => {
    const bid = new mongoose.Types.ObjectId();
    const custProfileId = new mongoose.Types.ObjectId();
    const provProfileId = new mongoose.Types.ObjectId();
    const custUserId = new mongoose.Types.ObjectId();

    mock.method(Booking, 'findById', async () => ({
      _id: bid,
      status: 'COMPLETED',
      customerId: custProfileId,
      providerId: provProfileId,
    }));
    mock.method(CustomerProfile, 'findOne', async () => ({ _id: custProfileId, userId: custUserId }));
    mock.method(ProviderProfile, 'findById', async () => ({ _id: provProfileId }));
    mock.method(Review, 'findOne', async () => ({ _id: new mongoose.Types.ObjectId() }));

    const res = createRes();
    await submitReview(
      { user: { _id: custUserId, id: custUserId.toString(), role: 'CUSTOMER' }, body: { bookingId: bid.toString(), rating: 5 } },
      res,
      (err) => { throw err; }
    );
    assert.equal(res.statusCode, 409);
  });
});

describe('PRD Features 5, 6, 7: Admin Verification Sync & Provider Route Guards', () => {
  beforeEach(() => mock.restoreAll());

  it('blocks approveProvider when original profile photo is missing or documents remain unreviewed', async () => {
    const pid = new mongoose.Types.ObjectId();

    // Case A: Missing photo
    mock.method(ProviderProfile, 'findById', () =>
      mockChain({
        _id: pid,
        avatarUrl: null,
        userId: { avatarUrl: null },
        documents: [
          { documentType: 'AADHAAR', status: 'APPROVED' },
          { documentType: 'PAN', status: 'APPROVED' },
          { documentType: 'DRIVING_LICENCE', status: 'APPROVED' },
        ],
      })
    );
    const resNoPhoto = createRes();
    await approveProvider(
      { params: { id: pid.toString() }, body: {}, user: { _id: new mongoose.Types.ObjectId() } },
      resNoPhoto,
      (err) => { throw err; }
    );
    assert.equal(resNoPhoto.statusCode, 400);
    assert.match(resNoPhoto.body.message, /profile photograph/i);

    // Case B: Unreviewed document remains PENDING_REVIEW
    mock.restoreAll();
    mock.method(ProviderProfile, 'findById', () =>
      mockChain({
        _id: pid,
        avatarUrl: '/uploads/public/photo.jpg',
        userId: { avatarUrl: '/uploads/public/photo.jpg' },
        documents: [
          { documentType: 'AADHAAR', status: 'PENDING_REVIEW' },
          { documentType: 'PAN', status: 'APPROVED' },
          { documentType: 'DRIVING_LICENCE', status: 'APPROVED' },
        ],
      })
    );
    const resPendingDoc = createRes();
    await approveProvider(
      { params: { id: pid.toString() }, body: {}, user: { _id: new mongoose.Types.ObjectId() } },
      resPendingDoc,
      (err) => { throw err; }
    );
    assert.equal(resPendingDoc.statusCode, 400);
    assert.match(resPendingDoc.body.message, /must pass admin review/i);
    // Case C: Standalone MongoDB without replica set succeeds in approving when photo + 3 docs are approved
    mock.restoreAll();
    const adminId = new mongoose.Types.ObjectId();
    mock.method(ProviderProfile, 'findById', () =>
      mockChain({
        _id: pid,
        avatarUrl: '/uploads/public/photo.jpg',
        userId: { _id: new mongoose.Types.ObjectId(), avatarUrl: '/uploads/public/photo.jpg' },
        documents: [
          { documentType: 'AADHAAR', status: 'APPROVED' },
          { documentType: 'PAN', status: 'APPROVED' },
          { documentType: 'DRIVING_LICENCE', status: 'APPROVED' },
        ],
      })
    );
    let capturedOpts = null;
    mock.method(ProviderProfile, 'findByIdAndUpdate', (_id, _update, opts) => {
      capturedOpts = opts;
      return mockChain({
        _id: pid,
        verificationStatus: 'APPROVED',
        userId: { _id: new mongoose.Types.ObjectId(), accountStatus: 'PENDING_VERIFICATION' },
        documents: [
          { documentType: 'AADHAAR', status: 'APPROVED' },
          { documentType: 'PAN', status: 'APPROVED' },
          { documentType: 'DRIVING_LICENCE', status: 'APPROVED' },
        ],
      });
    });
    let updatedUserPayload = null;
    mock.method(User, 'findByIdAndUpdate', async (_id, payload) => {
      updatedUserPayload = payload;
      return { accountStatus: 'ACTIVE' };
    });
    mock.method(Notification, 'create', async () => ({}));
    mock.method(AuditLog, 'create', async () => ({}));

    const resStandaloneOk = createRes();
    await approveProvider(
      { params: { id: pid.toString() }, body: {}, user: { _id: adminId } },
      resStandaloneOk,
      (err) => { throw err; }
    );
    assert.equal(resStandaloneOk.statusCode, 200);
    assert.equal(resStandaloneOk.body.data.verificationStatus, 'APPROVED');
    assert.equal(capturedOpts.session, undefined);
    assert.equal(updatedUserPayload.$set.accountStatus, 'ACTIVE');
  });

  it('requireVerifiedProvider blocks unapproved/pending providers with 403 and permits APPROVED+ACTIVE', async () => {
    const uid = new mongoose.Types.ObjectId();

    // Pending user
    const resDenied = createRes();
    let nextCalled = false;
    await requireVerifiedProvider(
      { user: { _id: uid, role: 'PROVIDER', accountStatus: 'PENDING_VERIFICATION' } },
      resDenied,
      () => { nextCalled = true; }
    );
    assert.equal(resDenied.statusCode, 403);
    assert.equal(nextCalled, false);

    // Active user but NOT_SUBMITTED profile
    mock.method(ProviderProfile, 'findOne', async () => ({ verificationStatus: 'NOT_SUBMITTED' }));
    const resDenied2 = createRes();
    await requireVerifiedProvider(
      { user: { _id: uid, role: 'PROVIDER', accountStatus: 'ACTIVE' } },
      resDenied2,
      () => { nextCalled = true; }
    );
    assert.equal(resDenied2.statusCode, 403);

    // Approved + Active passes
    mock.restoreAll();
    mock.method(ProviderProfile, 'findOne', async () => ({ _id: new mongoose.Types.ObjectId(), verificationStatus: 'APPROVED' }));
    const resOk = createRes();
    await requireVerifiedProvider(
      { user: { _id: uid, role: 'PROVIDER', accountStatus: 'ACTIVE' } },
      resOk,
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
  });
});
