import mongoose from 'mongoose';
import {
  Review,
  Booking,
  CustomerProfile,
  ProviderProfile,
  Notification,
} from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/apiResponse.js';

let indexMigrationChecked = false;
async function ensureCompoundReviewIndex() {
  if (indexMigrationChecked || mongoose.connection.readyState !== 1) return;
  indexMigrationChecked = true;
  try {
    const indexes = await Review.collection.indexes();
    const legacyUnique = indexes.find(
      (idx) => idx.name === 'bookingId_1' && idx.unique
    );
    if (legacyUnique) {
      await Review.collection.dropIndex('bookingId_1');
    }
    await Review.syncIndexes();
  } catch {
    // Ignore if collection does not exist yet
  }
}

async function recalculateProviderRating(providerId) {
  const allReviews = await Review.find({
    providerId,
    reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] },
  });
  const count = allReviews.length;
  const totalScore = allReviews.reduce((sum, r) => sum + (r.rating || 5), 0);
  const average = count > 0 ? Number((totalScore / count).toFixed(1)) : 0;
  return ProviderProfile.findByIdAndUpdate(
    providerId,
    { ratingAverage: average, ratingCount: count },
    { new: true }
  );
}

async function recalculateCustomerRating(customerId) {
  const allReviews = await Review.find({
    customerId,
    reviewDirection: 'PROVIDER_TO_CUSTOMER',
  });
  const count = allReviews.length;
  const totalScore = allReviews.reduce((sum, r) => sum + (r.rating || 5), 0);
  const average = count > 0 ? Number((totalScore / count).toFixed(1)) : 0;
  return CustomerProfile.findByIdAndUpdate(
    customerId,
    { ratingAverage: average, ratingCount: count },
    { new: true }
  );
}

function buildRatingSummary(reviews) {
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let total = 0;
  for (const r of reviews) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating || 0)));
    distribution[star] = (distribution[star] || 0) + 1;
    total += r.rating || 0;
  }
  const count = reviews.length;
  return {
    average: count > 0 ? Number((total / count).toFixed(1)) : 0,
    count,
    distribution,
  };
}

/**
 * POST /api/v1/reviews
 * Supports Two-Way Rating:
 * - CUSTOMER rates PROVIDER (CUSTOMER_TO_PROVIDER)
 * - PROVIDER rates CUSTOMER (PROVIDER_TO_CUSTOMER)
 */
export const submitReview = async (req, res, next) => {
  try {
    await ensureCompoundReviewIndex();

    const { bookingId, rating, comment, reviewText, criteriaRatings } = req.body;

    if (!bookingId || rating === undefined || rating === null) {
      return errorResponse(res, 'Booking ID and rating (1-5) are required', 400);
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return errorResponse(res, 'Invalid booking ID', 400);
    }

    const ratingNum = Number(rating);
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return errorResponse(res, 'Rating must be between 1 and 5 stars', 400);
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return errorResponse(res, 'Booking not found', 404);

    if (booking.status !== 'COMPLETED') {
      return errorResponse(res, 'Reviews can only be submitted for completed services', 400);
    }

    if (!booking.providerId || !booking.customerId) {
      return errorResponse(res, 'Both customer and provider must be assigned to this booking', 400);
    }

    const role = req.user.role;
    if (!['CUSTOMER', 'PROVIDER'].includes(role)) {
      return errorResponse(res, 'Only booking participants can submit reviews', 403);
    }

    let reviewDirection = 'CUSTOMER_TO_PROVIDER';
    let reviewerId = req.user._id || req.user.id;
    let revieweeId = null;

    if (role === 'CUSTOMER') {
      const customer = await CustomerProfile.findOne({ userId: reviewerId });
      if (!customer || booking.customerId.toString() !== customer._id.toString()) {
        return errorResponse(res, 'You can only review your own bookings', 403);
      }
      const provider = await ProviderProfile.findById(booking.providerId);
      reviewDirection = 'CUSTOMER_TO_PROVIDER';
      revieweeId = provider?.userId || null;
    } else if (role === 'PROVIDER') {
      const provider = await ProviderProfile.findOne({ userId: reviewerId });
      if (!provider || booking.providerId.toString() !== provider._id.toString()) {
        return errorResponse(res, 'You can only rate customers for your own assigned bookings', 403);
      }
      const customer = await CustomerProfile.findById(booking.customerId);
      reviewDirection = 'PROVIDER_TO_CUSTOMER';
      revieweeId = customer?.userId || null;
    }

    const existingReview = await Review.findOne({
      bookingId: booking._id,
      ...(reviewDirection === 'CUSTOMER_TO_PROVIDER'
        ? { reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] } }
        : { reviewDirection: 'PROVIDER_TO_CUSTOMER' }),
    });

    if (existingReview) {
      return errorResponse(res, 'You have already submitted a review for this booking', 409);
    }

    const cleanComment = String(comment ?? reviewText ?? '').trim();

    let review;
    try {
      review = await Review.create({
        bookingId: booking._id,
        customerId: booking.customerId,
        providerId: booking.providerId,
        serviceId: booking.serviceId,
        reviewerId,
        revieweeId,
        reviewerRole: role,
        reviewDirection,
        rating: Math.round(ratingNum),
        comment: cleanComment,
        criteriaRatings: criteriaRatings || undefined,
      });
    } catch (err) {
      if (err.code === 11000) {
        return errorResponse(res, 'You have already submitted a review for this booking', 409);
      }
      throw err;
    }

    if (reviewDirection === 'CUSTOMER_TO_PROVIDER') {
      const updatedProvider = await recalculateProviderRating(booking.providerId);
      if (updatedProvider?.userId) {
        await Notification.create({
          userId: updatedProvider.userId,
          title: `⭐ New ${review.rating}-Star Review Received!`,
          message: `A customer rated your service: "${cleanComment || 'Great service!'}"`,
          type: 'REVIEW',
          data: { reviewId: review._id.toString(), bookingId: booking._id.toString() },
        });
      }
    } else {
      const updatedCustomer = await recalculateCustomerRating(booking.customerId);
      if (updatedCustomer?.userId) {
        await Notification.create({
          userId: updatedCustomer.userId,
          title: `⭐ New ${review.rating}-Star Provider Feedback!`,
          message: `Your technician rated your booking interaction (${review.rating}/5).`,
          type: 'REVIEW',
          data: { reviewId: review._id.toString(), bookingId: booking._id.toString() },
        });
      }
    }

    return successResponse(res, 'Review submitted successfully', review, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/reviews/:id
 * Allows the original reviewer to edit their existing review instead of creating duplicates.
 */
export const updateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rating, comment, reviewText, criteriaRatings } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 'Invalid review ID', 400);
    }

    const review = await Review.findById(id);
    if (!review) return errorResponse(res, 'Review not found', 404);

    const requesterId = (req.user._id || req.user.id).toString();
    let isOwner = review.reviewerId?.toString() === requesterId;
    if (!isOwner && req.user.role === 'CUSTOMER' && review.reviewDirection !== 'PROVIDER_TO_CUSTOMER') {
      const customer = await CustomerProfile.findOne({ userId: requesterId });
      isOwner = customer && review.customerId.toString() === customer._id.toString();
    } else if (!isOwner && req.user.role === 'PROVIDER' && review.reviewDirection === 'PROVIDER_TO_CUSTOMER') {
      const provider = await ProviderProfile.findOne({ userId: requesterId });
      isOwner = provider && review.providerId.toString() === provider._id.toString();
    }

    if (!isOwner) {
      return errorResponse(res, 'You can only edit your own reviews', 403);
    }

    if (rating !== undefined) {
      const ratingNum = Number(rating);
      if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        return errorResponse(res, 'Rating must be between 1 and 5 stars', 400);
      }
      review.rating = Math.round(ratingNum);
    }
    if (comment !== undefined || reviewText !== undefined) {
      review.comment = String(comment ?? reviewText ?? '').trim();
    }
    if (criteriaRatings !== undefined) {
      review.criteriaRatings = criteriaRatings;
    }

    await review.save();

    if (review.reviewDirection === 'PROVIDER_TO_CUSTOMER') {
      await recalculateCustomerRating(review.customerId);
    } else {
      await recalculateProviderRating(review.providerId);
    }

    return successResponse(res, 'Review updated successfully', review);
  } catch (error) {
    next(error);
  }
};

export const getProviderReviews = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 'Invalid provider ID', 400);
    }

    const reviews = await Review.find({
      providerId: id,
      reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] },
    })
      .populate('customerId', 'fullName')
      .populate('bookingId', 'bookingNumber serviceId')
      .sort({ createdAt: -1 })
      .lean();

    const summary = buildRatingSummary(reviews);

    return successResponse(res, 'Provider reviews retrieved', reviews, 200, { summary });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/reviews/customer/:customerId
 * Authorized for ADMIN, owning CUSTOMER, or PROVIDER with a booking for this customer.
 * Returns customer reputation without leaking private contact info.
 */
export const getCustomerReviews = async (req, res, next) => {
  try {
    const { customerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return errorResponse(res, 'Invalid customer ID', 400);
    }

    const customer = await CustomerProfile.findById(customerId).lean();
    if (!customer) return errorResponse(res, 'Customer not found', 404);

    if (req.user.role === 'CUSTOMER') {
      if (customer.userId.toString() !== req.user.id.toString()) {
        return errorResponse(res, 'Access denied to another customer reviews', 403);
      }
    } else if (req.user.role === 'PROVIDER') {
      const provider = await ProviderProfile.findOne({ userId: req.user.id });
      const hasBooking = provider
        ? await Booking.exists({ customerId: customer._id, providerId: provider._id })
        : false;
      if (!hasBooking) {
        return errorResponse(res, 'You can only view feedback for customers you serve', 403);
      }
    } else if (req.user.role !== 'ADMIN') {
      return errorResponse(res, 'Access denied', 403);
    }

    const reviews = await Review.find({
      customerId: customer._id,
      reviewDirection: 'PROVIDER_TO_CUSTOMER',
    })
      .populate('providerId', 'fullName businessName avatarUrl')
      .populate('bookingId', 'bookingNumber serviceId')
      .sort({ createdAt: -1 })
      .lean();

    const summary = buildRatingSummary(reviews);

    return successResponse(res, 'Customer reviews retrieved', reviews, 200, { summary });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/reviews/booking/:bookingId
 * Returns both directional reviews for a booking.
 */
export const getBookingReviews = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return errorResponse(res, 'Invalid booking ID', 400);
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return errorResponse(res, 'Booking not found', 404);

    if (req.user.role === 'CUSTOMER') {
      const customer = await CustomerProfile.findOne({ userId: req.user.id });
      if (!customer || booking.customerId.toString() !== customer._id.toString()) {
        return errorResponse(res, 'Access denied', 403);
      }
    } else if (req.user.role === 'PROVIDER') {
      const provider = await ProviderProfile.findOne({ userId: req.user.id });
      if (!provider || booking.providerId?.toString() !== provider._id.toString()) {
        return errorResponse(res, 'Access denied', 403);
      }
    }

    const reviews = await Review.find({ bookingId: booking._id }).lean();
    const customerReview = reviews.find(
      (r) => r.reviewDirection === 'CUSTOMER_TO_PROVIDER' || !r.reviewDirection
    ) || null;
    const providerReview = reviews.find(
      (r) => r.reviewDirection === 'PROVIDER_TO_CUSTOMER'
    ) || null;

    return successResponse(res, 'Booking reviews retrieved', {
      customerReview,
      providerReview,
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyReviews = async (req, res, next) => {
  try {
    if (req.user.role === 'CUSTOMER') {
      const customer = await CustomerProfile.findOne({ userId: req.user.id });
      if (!customer) return successResponse(res, 'Reviews', []);

      const reviews = await Review.find({
        customerId: customer._id,
        reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] },
      })
        .populate('providerId', 'fullName businessName avatarUrl')
        .populate('bookingId', 'bookingNumber serviceId')
        .sort({ createdAt: -1 })
        .lean();

      return successResponse(res, 'My reviews', reviews);
    } else if (req.user.role === 'PROVIDER') {
      const provider = await ProviderProfile.findOne({ userId: req.user.id });
      if (!provider) return successResponse(res, 'Reviews', []);

      const reviews = await Review.find({
        providerId: provider._id,
        reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] },
      })
        .populate('customerId', 'fullName')
        .populate('bookingId', 'bookingNumber serviceId')
        .sort({ createdAt: -1 })
        .lean();

      return successResponse(res, 'My reviews', reviews);
    }

    return successResponse(res, 'Reviews', []);
  } catch (error) {
    next(error);
  }
};

export const replyToReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { providerReply } = req.body;

    const provider = await ProviderProfile.findOne({ userId: req.user.id });
    if (!provider) return errorResponse(res, 'Provider profile required', 403);

    const review = await Review.findById(id);
    if (!review) return errorResponse(res, 'Review not found', 404);

    if (review.providerId.toString() !== provider._id.toString()) {
      return errorResponse(res, 'You can only reply to reviews for your services', 403);
    }

    review.providerReply = providerReply;
    await review.save();

    return successResponse(res, 'Reply added to review', review);
  } catch (error) {
    next(error);
  }
};
