import mongoose from 'mongoose';
import {
  Favorite,
  CustomerProfile,
  ProviderProfile,
  ProviderService,
} from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/apiResponse.js';

async function getOrCreateCustomer(user) {
  let customer = await CustomerProfile.findOne({ userId: user._id || user.id });
  if (!customer) {
    customer = await CustomerProfile.create({
      userId: user._id || user.id,
      fullName: user.fullName || 'Customer',
    });
  }
  return customer;
}

/**
 * GET /api/v1/customer/favorites (and /api/v1/favorites)
 */
export const getFavorites = async (req, res, next) => {
  try {
    const customer = await getOrCreateCustomer(req.user);

    const favorites = await Favorite.find({ customerId: customer._id })
      .populate({
        path: 'providerId',
        select: '-documents -verifiedByAdminId -verificationNotes -rejectionReason -permanentAddress',
        populate: [
          { path: 'userId', select: 'fullName avatarUrl accountStatus' },
          { path: 'categoryIds', select: 'name slug' },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    const providerIds = favorites
      .map((f) => f.providerId?._id)
      .filter(Boolean);

    const services = await ProviderService.find({
      providerId: { $in: providerIds },
      isActive: true,
    })
      .populate({ path: 'serviceId', populate: { path: 'categoryId', select: 'name slug' } })
      .lean();

    const servicesByProvider = new Map();
    for (const ps of services) {
      const k = ps.providerId.toString();
      if (!servicesByProvider.has(k)) servicesByProvider.set(k, []);
      servicesByProvider.get(k).push({
        ...ps,
        id: ps._id.toString(),
        service: ps.serviceId
          ? { ...ps.serviceId, id: ps.serviceId._id?.toString(), category: ps.serviceId.categoryId }
          : null,
      });
    }

    const result = favorites
      .filter((f) => f.providerId)
      .map((fav) => {
        const p = fav.providerId;
        const pid = p._id.toString();
        const isEligibleForBooking =
          p.verificationStatus === 'APPROVED' &&
          p.isAvailable !== false &&
          (!p.userId || p.userId.accountStatus === 'ACTIVE');

        return {
          id: fav._id.toString(),
          providerId: pid,
          createdAt: fav.createdAt,
          isEligibleForBooking,
          provider: {
            ...p,
            id: pid,
            avatarUrl: p.avatarUrl || p.userId?.avatarUrl || null,
            user: p.userId,
            services: servicesByProvider.get(pid) || [],
            isEligibleForBooking,
          },
        };
      });

    return successResponse(res, 'Favorites retrieved', result);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/customer/favorites (and /api/v1/favorites)
 */
export const addFavorite = async (req, res, next) => {
  try {
    const { providerId } = req.body;
    if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
      return errorResponse(res, 'Valid providerId is required', 400);
    }

    const customer = await getOrCreateCustomer(req.user);

    const provider = await ProviderProfile.findById(providerId)
      .select('-documents -verifiedByAdminId -verificationNotes -rejectionReason -permanentAddress')
      .lean();
    if (!provider) {
      return errorResponse(res, 'Provider not found', 404);
    }

    let fav = await Favorite.findOne({
      customerId: customer._id,
      providerId: provider._id,
    });

    if (fav) {
      return successResponse(
        res,
        'Provider is already saved to wishlist',
        {
          id: fav._id.toString(),
          providerId: provider._id.toString(),
          provider: { ...provider, id: provider._id.toString() },
          createdAt: fav.createdAt,
        },
        200
      );
    }

    try {
      fav = await Favorite.create({
        customerId: customer._id,
        providerId: provider._id,
      });
    } catch (err) {
      if (err.code === 11000) {
        fav = await Favorite.findOne({ customerId: customer._id, providerId: provider._id });
      } else {
        throw err;
      }
    }

    return successResponse(
      res,
      'Provider added to wishlist',
      {
        id: fav._id.toString(),
        providerId: provider._id.toString(),
        provider: { ...provider, id: provider._id.toString() },
        createdAt: fav.createdAt,
      },
      201
    );
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/customer/favorites/:providerId (and /api/v1/favorites/:providerId)
 */
export const removeFavorite = async (req, res, next) => {
  try {
    const { providerId } = req.params;
    if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
      return errorResponse(res, 'Valid providerId is required', 400);
    }

    const customer = await getOrCreateCustomer(req.user);

    await Favorite.findOneAndDelete({
      customerId: customer._id,
      providerId,
    });

    return successResponse(res, 'Provider removed from wishlist', { providerId });
  } catch (error) {
    next(error);
  }
};
