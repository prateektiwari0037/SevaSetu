import mongoose from 'mongoose';
import fs from 'fs';
import {
  ProviderProfile,
  ProviderService,
  Service,
  Category,
  Booking,
  Review,
  Notification,
  User,
} from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/apiResponse.js';
import { validateImageMagicBytes, safeUnlinkLocalUpload } from '../../middleware/upload.js';
import { logAuditEvent } from '../../utils/auditLogger.js';

/**
 * Helper to get provider profile for logged-in user
 */
async function getOrCreateProviderProfile(userId, userObj = {}) {
  let profile = await ProviderProfile.findOne({ userId });
  if (!profile) {
    profile = await ProviderProfile.create({
      userId,
      fullName: userObj.fullName || '',
      verificationStatus: 'DRAFT',
      city: userObj.city || '',
      servicePincode: userObj.servicePincode || userObj.pincode || '',
      isAvailable: true,
    });
  }
  return profile;
}

// -------------------------------------------------------------
// 1. PROVIDER PROFILE & ONBOARDING
// -------------------------------------------------------------

export const getMyProviderProfile = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);
    await profile.populate([
      { path: 'userId', select: 'fullName email phone avatarUrl role' },
      { path: 'categoryIds', select: 'name slug iconUrl' },
      { path: 'serviceIds', select: 'name slug basePrice' },
    ]);

    // Also get active offered services count
    const servicesCount = await ProviderService.countDocuments({
      providerId: profile._id,
      isActive: true,
    });

    const responseData = profile.toObject();
    responseData.servicesCount = servicesCount;

    return successResponse(res, 'Provider profile retrieved successfully', responseData);
  } catch (error) {
    next(error);
  }
};

export const updateMyProviderProfile = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const {
      fullName,
      businessName,
      bio,
      avatarUrl,
      experienceYears,
      skills,
      primaryCategory,
      categoryIds,
      serviceIds,
      city,
      area,
      servicePincode,
      serviceAreas,
      serviceRadiusKm,
      isAvailable,
    } = req.body;

    if (fullName !== undefined) {
      profile.fullName = fullName;
      await User.findByIdAndUpdate(req.user.id, { fullName });
    }
    if (businessName !== undefined) profile.businessName = businessName;
    if (bio !== undefined) profile.bio = bio;
    if (avatarUrl !== undefined) {
      profile.avatarUrl = avatarUrl;
      await User.findByIdAndUpdate(req.user.id, { avatarUrl });
    }
    if (experienceYears !== undefined) profile.experienceYears = Number(experienceYears) || 0;
    if (skills !== undefined) profile.skills = Array.isArray(skills) ? skills : [];
    if (primaryCategory !== undefined) profile.primaryCategory = primaryCategory;
    if (categoryIds !== undefined) profile.categoryIds = categoryIds;
    if (serviceIds !== undefined) profile.serviceIds = serviceIds;
    if (city !== undefined) profile.city = city;
    if (area !== undefined) profile.area = area;
    if (servicePincode !== undefined) profile.servicePincode = servicePincode;
    if (serviceAreas !== undefined) profile.serviceAreas = serviceAreas;
    if (serviceRadiusKm !== undefined) profile.serviceRadiusKm = Number(serviceRadiusKm) || 10;
    if (isAvailable !== undefined) profile.isAvailable = Boolean(isAvailable);

    await profile.save();

    return successResponse(res, 'Provider profile updated successfully', profile);
  } catch (error) {
    next(error);
  }
};

/**
 * Sanitize a provider document for public discovery so private KYC documents
 * and exact home coordinates are never leaked.
 */
function toPublicProviderDTO(p) {
  if (!p) return null;
  const { documents, verifiedByAdminId, verificationNotes, rejectionReason, currentLocation, permanentAddress, ...rest } = p;
  return {
    ...rest,
    id: (p._id || p.id)?.toString(),
    avatarUrl: p.avatarUrl || p.userId?.avatarUrl || null,
    user: p.userId && typeof p.userId === 'object'
      ? {
          id: p.userId._id?.toString(),
          fullName: p.userId.fullName,
          avatarUrl: p.userId.avatarUrl || p.avatarUrl || null,
          accountStatus: p.userId.accountStatus,
        }
      : undefined,
    city: p.city || currentLocation?.city || '',
    area: p.area || currentLocation?.locality || '',
    servicePincode: p.servicePincode || currentLocation?.pincode || '',
  };
}

// -------------------------------------------------------------
// 1B. MANDATORY ORIGINAL PROFILE PHOTO UPLOAD (Feature 6)
// -------------------------------------------------------------

export const uploadProfilePhoto = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    if (!req.file) {
      return errorResponse(res, 'Please select a valid image file (JPG, JPEG, PNG, or WEBP, max 5MB)', 400);
    }

    if (!validateImageMagicBytes(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {}
      return errorResponse(res, 'Corrupted or unsupported image contents. Please upload a valid JPG, PNG, or WEBP photo.', 400);
    }

    const oldAvatar = profile.avatarUrl;
    const newPhotoUrl = `/uploads/public/${req.file.filename}`;

    profile.avatarUrl = newPhotoUrl;
    profile.photoConfirmedOwn = req.body?.photoConfirmedOwn === 'false' || req.body?.photoConfirmedOwn === false ? false : true;
    await profile.save();

    await User.findByIdAndUpdate(req.user.id, { avatarUrl: newPhotoUrl });

    if (oldAvatar && oldAvatar !== newPhotoUrl && oldAvatar.startsWith('/uploads/')) {
      safeUnlinkLocalUpload(oldAvatar);
    }

    await logAuditEvent(req, 'PROVIDER_PHOTO_UPLOADED', { photoUrl: newPhotoUrl }, req.user.id);

    return successResponse(res, 'Profile photograph uploaded successfully', {
      avatarUrl: profile.avatarUrl,
      photoConfirmedOwn: profile.photoConfirmedOwn,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 2. KYC VERIFICATION
// -------------------------------------------------------------

export const getVerificationStatus = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);
    const freshUser = await User.findById(req.user.id).select('accountStatus avatarUrl').lean();

    return successResponse(res, 'Verification status retrieved', {
      verificationStatus: profile.verificationStatus,
      accountStatus: freshUser?.accountStatus || req.user.accountStatus || 'PENDING_VERIFICATION',
      avatarUrl: profile.avatarUrl || freshUser?.avatarUrl || null,
      photoConfirmedOwn: Boolean(profile.photoConfirmedOwn),
      verifiedAt: profile.verifiedAt || null,
      rejectionReason: profile.rejectionReason || '',
      verificationNotes: profile.verificationNotes || '',
      documents: profile.documents || [],
      canResubmit: ['NOT_SUBMITTED', 'REJECTED', 'DRAFT', 'PENDING_VERIFICATION'].includes(profile.verificationStatus),
    });
  } catch (error) {
    next(error);
  }
};

export const submitVerification = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    if (profile.verificationStatus === 'APPROVED') {
      return errorResponse(res, 'Profile is already verified and approved', 400);
    }
    if (profile.verificationStatus === 'SUSPENDED') {
      return errorResponse(res, 'Account is suspended. Contact support.', 403);
    }

    const {
      documentType,
      docType,
      documentUrl,
      fileUrl,
      frontImageUrl,
      backImageUrl,
      documentNumber,
      notes,
      documents: submittedDocs,
      action,
      photoConfirmedOwn,
    } = req.body || {};

    // 1. Batch upload / submit 3 mandatory documents flow (Features 6 & 7)
    if (Array.isArray(submittedDocs) && submittedDocs.length > 0) {
      // Mandatory Original Profile Photo check before final verification submission
      if (!profile.avatarUrl) {
        return errorResponse(
          res,
          'You must upload your original profile photograph before submitting KYC verification.',
          400
        );
      }

      if (photoConfirmedOwn === false) {
        return errorResponse(
          res,
          'Please confirm that the uploaded photograph clearly depicts you.',
          400
        );
      }

      if (photoConfirmedOwn === true) {
        profile.photoConfirmedOwn = true;
      }

      // Validate distinct document types (at least 3 different types required)
      const validTypes = submittedDocs
        .map((d) => (d.documentType || d.docType || '').toUpperCase())
        .filter(Boolean);
      const distinctTypes = new Set(validTypes);

      if (distinctTypes.size < 3) {
        return errorResponse(
          res,
          `At least 3 different document types are required before submitting verification. You provided ${distinctTypes.size}.`,
          400
        );
      }

      // Validate that both front and back images are present for every document
      for (const doc of submittedDocs) {
        const front = doc.frontImageUrl || doc.documentUrl || doc.fileUrl;
        const back = doc.backImageUrl;
        if (!front || !back) {
          return errorResponse(
            res,
            `Both front and back images are mandatory for every document (${doc.documentType || 'document'}).`,
            400
          );
        }
      }

      profile.documents = submittedDocs.map((d) => {
        const dType = (d.documentType || d.docType || 'OTHER').toUpperCase();
        const front = d.frontImageUrl || d.documentUrl || d.fileUrl;
        const back = d.backImageUrl;
        return {
          documentType: dType,
          documentUrl: front,
          frontImageUrl: front,
          backImageUrl: back,
          documentNumber: d.documentNumber || '',
          status: 'PENDING_REVIEW',
          rejectionReason: '',
          verified: false,
          reviewedBy: null,
          reviewedAt: null,
          uploadedAt: new Date(),
        };
      });

      profile.verificationStatus = 'PENDING_REVIEW';
      profile.rejectionReason = '';
      if (notes) profile.verificationNotes = notes;
      await profile.save();

      await logAuditEvent(req, 'PROVIDER_KYC_SUBMITTED', { documentCount: profile.documents.length }, req.user.id);

      await Notification.create({
        userId: req.user.id,
        title: 'KYC Verification Submitted',
        message: 'Your profile photo and 3 government verification documents have been submitted and are under administrative review.',
        type: 'VERIFICATION',
        data: { status: 'PENDING_REVIEW' },
      });

      return successResponse(res, 'All 3 verification documents submitted successfully for review', {
        verificationStatus: profile.verificationStatus,
        avatarUrl: profile.avatarUrl,
        documents: profile.documents,
      });
    }

    // 2. Single document upload (PROV-01: Fix missing documentType bug)
    const type = (documentType || docType || 'ID_PROOF').toUpperCase();
    let front = frontImageUrl || documentUrl || fileUrl;
    let back = backImageUrl || '';
    let originalName = '';
    let mimeType = '';
    let size = 0;

    if (req.file) {
      front = `/api/v1/uploads/private/${req.file.filename}`;
      originalName = req.file.originalname;
      mimeType = req.file.mimetype;
      size = req.file.size;
    }

    if (!front) {
      return errorResponse(res, 'Please upload a verification document image', 400);
    }

    const docObj = {
      documentType: type, // PROV-01: Correctly use resolved type
      documentUrl: front,
      frontImageUrl: front,
      backImageUrl: back,
      documentNumber: documentNumber || '',
      originalName,
      mimeType,
      size,
      status: 'PENDING_REVIEW',
      rejectionReason: '',
      verified: false,
      uploadedAt: new Date(),
    };

    // Update existing document if same type, else push
    const existingIdx = profile.documents.findIndex((d) => d.documentType === type);
    if (existingIdx >= 0) {
      profile.documents[existingIdx] = docObj;
    } else {
      profile.documents.push(docObj);
    }

    // Check count of distinct documents
    const distinctTypes = new Set(profile.documents.map((d) => d.documentType));
    if (action === 'SUBMIT_KYC') {
      if (!profile.avatarUrl) {
        return errorResponse(
          res,
          'You must upload your original profile photograph before submitting KYC verification.',
          400
        );
      }
      if (distinctTypes.size < 3) {
        return errorResponse(res, 'At least 3 distinct documents are required to submit KYC verification.', 400);
      }
      profile.verificationStatus = 'PENDING_REVIEW';
      profile.rejectionReason = '';
    } else if (distinctTypes.size >= 3 && profile.avatarUrl) {
      profile.verificationStatus = 'PENDING_REVIEW';
      profile.rejectionReason = '';
    }

    if (notes) profile.verificationNotes = notes;
    await profile.save();

    await Notification.create({
      userId: req.user.id,
      title: 'KYC Document Uploaded',
      message: `Document ${type} has been uploaded to your verification file.`,
      type: 'VERIFICATION',
      data: { status: profile.verificationStatus },
    });

    return successResponse(res, 'Verification document saved successfully', {
      verificationStatus: profile.verificationStatus,
      documents: profile.documents,
      distinctCount: distinctTypes.size,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 3. PROVIDER SERVICE MANAGEMENT (Fixed Pricing)
// -------------------------------------------------------------

export const getProviderServices = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const services = await ProviderService.find({ providerId: profile._id })
      .populate('serviceId')
      .populate('categoryId')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = services.map((ps) => ({
      ...ps,
      id: ps._id.toString(),
      service: ps.serviceId,
      category: ps.categoryId,
    }));

    return successResponse(res, 'Provider services retrieved', formatted);
  } catch (error) {
    next(error);
  }
};

export const addProviderService = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    if (profile.verificationStatus === 'SUSPENDED') {
      return errorResponse(res, 'Suspended providers cannot add services', 403);
    }

    const { serviceId, fixedPrice, customPrice, estimatedDurationMinutes, description } = req.body;

    if (!serviceId) {
      return errorResponse(res, 'Platform serviceId is required', 400);
    }

    // Verify service exists on platform (Providers must choose from approved categories/services)
    const platformService = await Service.findById(serviceId);
    if (!platformService) {
      return errorResponse(res, 'Selected platform service does not exist', 404);
    }

    const price = fixedPrice !== undefined ? Number(fixedPrice) : (customPrice !== undefined ? Number(customPrice) : platformService.basePrice);
    if (isNaN(price) || price < 0) {
      return errorResponse(res, 'Valid fixed price is required (INR)', 400);
    }

    // Check if provider already offers this service
    const existing = await ProviderService.findOne({
      providerId: profile._id,
      serviceId,
    });

    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        existing.fixedPrice = price;
        if (estimatedDurationMinutes) {
          existing.estimatedDurationMinutes = Number(estimatedDurationMinutes);
        }
        if (description !== undefined) existing.description = description;
        await existing.save();
        return successResponse(res, 'Service re-activated for your profile', existing);
      }
      return errorResponse(res, 'You have already added this service offering', 409);
    }

    const newProviderService = await ProviderService.create({
      providerId: profile._id,
      serviceId: platformService._id,
      categoryId: platformService.categoryId,
      fixedPrice: price,
      currency: 'INR',
      estimatedDurationMinutes: Number(estimatedDurationMinutes) || platformService.durationMinutes || 60,
      description: description || platformService.description || '',
      isActive: true,
    });

    // Also add to provider's serviceIds array if not present
    if (!profile.serviceIds.includes(platformService._id)) {
      profile.serviceIds.push(platformService._id);
    }
    if (!profile.categoryIds.includes(platformService.categoryId)) {
      profile.categoryIds.push(platformService.categoryId);
    }
    await profile.save();

    await newProviderService.populate(['serviceId', 'categoryId']);

    return successResponse(res, 'Service added successfully to provider profile', newProviderService, 201);
  } catch (error) {
    next(error);
  }
};

export const updateProviderService = async (req, res, next) => {
  try {
    const { id } = req.params;
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const providerService = await ProviderService.findOne({
      _id: id,
      providerId: profile._id,
    });

    if (!providerService) {
      return errorResponse(res, 'Offered service not found for this provider', 404);
    }

    const { fixedPrice, estimatedDurationMinutes, description, isActive } = req.body;

    if (fixedPrice !== undefined) {
      const price = Number(fixedPrice);
      if (isNaN(price) || price < 0) {
        return errorResponse(res, 'Fixed price must be a non-negative number', 400);
      }
      providerService.fixedPrice = price;
    }
    if (estimatedDurationMinutes !== undefined) {
      providerService.estimatedDurationMinutes = Number(estimatedDurationMinutes) || 60;
    }
    if (description !== undefined) providerService.description = description;
    if (isActive !== undefined) providerService.isActive = Boolean(isActive);

    await providerService.save();

    return successResponse(res, 'Offered service updated successfully', providerService);
  } catch (error) {
    next(error);
  }
};

export const deleteProviderService = async (req, res, next) => {
  try {
    const { id } = req.params;
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const providerService = await ProviderService.findOneAndDelete({
      _id: id,
      providerId: profile._id,
    });

    if (!providerService) {
      return errorResponse(res, 'Offered service not found', 404);
    }

    // Remove from provider's serviceIds
    profile.serviceIds = profile.serviceIds.filter(
      (sid) => sid.toString() !== providerService.serviceId.toString()
    );
    await profile.save();

    return successResponse(res, 'Offered service removed successfully');
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 4. AVAILABILITY MANAGEMENT
// -------------------------------------------------------------

export const getAvailability = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    // Fetch existing active booking blocks to prevent overlap
    const activeBookings = await Booking.find({
      providerId: profile._id,
      status: { $in: ['ACCEPTED', 'IN_PROGRESS'] },
      bookingDate: { $gte: new Date() },
    })
      .select('bookingNumber bookingDate timeSlot status')
      .lean();

    return successResponse(res, 'Provider availability retrieved', {
      isAvailable: profile.isAvailable,
      weeklySchedule: profile.availability?.weeklySchedule || [],
      unavailableDates: profile.availability?.unavailableDates || [],
      timeOffBlocks: profile.availability?.timeOffBlocks || [],
      activeBookingBlocks: activeBookings,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAvailability = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const {
      isAvailable,
      weeklySchedule,
      unavailableDates,
      timeOffBlocks,
    } = req.body;

    if (isAvailable !== undefined) {
      profile.isAvailable = Boolean(isAvailable);
    }

    if (weeklySchedule && Array.isArray(weeklySchedule)) {
      // Validate days
      const validDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
      for (const item of weeklySchedule) {
        if (!validDays.includes(item.day)) {
          return errorResponse(res, `Invalid day name: ${item.day}`, 400);
        }
      }
      profile.availability.weeklySchedule = weeklySchedule;
    }

    if (unavailableDates && Array.isArray(unavailableDates)) {
      profile.availability.unavailableDates = unavailableDates.map((d) => new Date(d));
    }

    if (timeOffBlocks && Array.isArray(timeOffBlocks)) {
      profile.availability.timeOffBlocks = timeOffBlocks.map((t) => ({
        startDate: new Date(t.startDate),
        endDate: new Date(t.endDate),
        reason: t.reason || 'Time Off',
      }));
    }

    await profile.save();

    return successResponse(res, 'Availability schedule updated successfully', {
      isAvailable: profile.isAvailable,
      availability: profile.availability,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 5. BOOKING MANAGEMENT (Provider View & Actions)
// -------------------------------------------------------------

export const getMyBookings = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const { status, date, page = 1, limit = 20 } = req.query;

    const query = {
      $or: [{ providerId: profile._id }],
    };

    // If provider is approved, they can also see unassigned PENDING bookings in their service pincode
    if (profile.verificationStatus === 'APPROVED' && profile.isAvailable) {
      const matchPincodes = [profile.servicePincode];
      if (profile.serviceAreas && profile.serviceAreas.length > 0) {
        profile.serviceAreas.forEach((sa) => {
          if (sa.pincode) matchPincodes.push(sa.pincode);
        });
      }

      query.$or.push({
        providerId: null,
        status: 'PENDING',
        addressPincode: { $in: matchPincodes },
        ...(profile.serviceIds?.length ? { serviceId: { $in: profile.serviceIds } } : {}),
      });
    }

    if (status) {
      query.status = status;
    }

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      query.bookingDate = { $gte: startOfDay, $lte: endOfDay };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const bookings = await Booking.find(query)
      .populate('serviceId', 'name basePrice durationMinutes imageUrl')
      .populate({
        path: 'customerId',
        populate: { path: 'userId', select: 'fullName email mobile avatarUrl' },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Booking.countDocuments(query);

    const formatted = bookings.map((b) => {
      const custUser = b.customerId?.userId && typeof b.customerId.userId === 'object' ? b.customerId.userId : null;
      const fallbackPhone = b.addressSnapshot?.contactPhone || '';
      return {
        ...b,
        id: b._id.toString(),
        service: b.serviceId,
        customer: b.customerId
          ? {
              ...b.customerId,
              id: b.customerId._id?.toString(),
              user: custUser
                ? {
                    ...custUser,
                    id: custUser._id?.toString(),
                    phone: custUser.mobile || fallbackPhone,
                  }
                : null,
            }
          : null,
      };
    });

    return successResponse(res, 'Provider bookings retrieved', {
      bookings: formatted,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 6. EARNINGS DASHBOARD
// -------------------------------------------------------------

export const getEarnings = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    // Get all completed bookings for this provider
    const completedBookings = await Booking.find({
      providerId: profile._id,
      status: 'COMPLETED',
    })
      .populate('serviceId', 'name basePrice')
      .populate({
        path: 'customerId',
        populate: { path: 'userId', select: 'fullName phone' },
      })
      .sort({ updatedAt: -1 })
      .lean();

    let totalServiceValue = 0;
    let cashCollected = 0;
    let pendingCollection = 0;

    const breakdown = completedBookings.map((b) => {
      const amount = b.totalAmount || 0;
      totalServiceValue += amount;

      if (b.isPaid) {
        cashCollected += amount;
      } else {
        pendingCollection += amount;
      }

      // Platform commission 10%
      const commission = Math.round(amount * 0.1);
      const netEarnings = amount - commission;

      return {
        bookingId: b._id.toString(),
        bookingNumber: b.bookingNumber,
        serviceName: b.serviceId?.name || 'Service',
        customerName: b.customerId?.userId?.fullName || 'Customer',
        completedDate: b.updatedAt,
        grossAmount: amount,
        platformCommission: commission,
        netEarnings,
        paymentMethod: b.paymentMethod,
        isPaid: b.isPaid,
      };
    });

    const totalCommission = Math.round(totalServiceValue * 0.1);
    const providerNetEarnings = totalServiceValue - totalCommission;

    return successResponse(res, 'Earnings calculated successfully', {
      summary: {
        completedJobsCount: completedBookings.length,
        totalServiceValue,
        cashCollected,
        pendingCollection,
        platformCommission: totalCommission,
        providerNetEarnings,
        currency: 'INR',
      },
      breakdown,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 7. PROVIDER REVIEWS
// -------------------------------------------------------------

export const getProviderReviews = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const reviews = await Review.find({ providerId: profile._id })
      .populate('customerId', 'fullName avatarUrl')
      .populate('bookingId', 'bookingNumber serviceId')
      .sort({ createdAt: -1 })
      .lean();

    // Rating distribution
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let totalScore = 0;

    reviews.forEach((r) => {
      const score = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      distribution[score] = (distribution[score] || 0) + 1;
      totalScore += r.rating || 5;
    });

    const averageRating = reviews.length > 0 ? Number((totalScore / reviews.length).toFixed(1)) : 0;

    return successResponse(res, 'Provider reviews retrieved', {
      averageRating,
      totalReviews: reviews.length,
      distribution,
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 8. PORTFOLIO MANAGEMENT
// -------------------------------------------------------------

export const uploadPortfolioImage = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    const { description, imageUrl } = req.body;
    let url = imageUrl;

    if (req.file) {
      url = `/uploads/${req.file.filename}`;
    }

    if (!url) {
      return errorResponse(res, 'Image file or imageUrl is required', 400);
    }

    const portfolioItem = {
      url,
      description: description || '',
      order: profile.portfolioImages.length,
      uploadedAt: new Date(),
    };

    profile.portfolioImages.push(portfolioItem);
    await profile.save();

    return successResponse(res, 'Portfolio image added successfully', profile.portfolioImages, 201);
  } catch (error) {
    next(error);
  }
};

export const deletePortfolioImage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    profile.portfolioImages = profile.portfolioImages.filter(
      (img) => img._id.toString() !== id
    );
    await profile.save();

    return successResponse(res, 'Portfolio image removed successfully', profile.portfolioImages);
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 9. DASHBOARD STATS
// -------------------------------------------------------------

export const getDashboardStats = async (req, res, next) => {
  try {
    const profile = await getOrCreateProviderProfile(req.user.id, req.user);

    // Bookings count by status
    const bookings = await Booking.find({ providerId: profile._id }).lean();

    let totalBookings = bookings.length;
    let pendingBookings = 0;
    let activeBookings = 0;
    let completedBookings = 0;
    let cancelledBookings = 0;
    let totalEarnings = 0;

    bookings.forEach((b) => {
      if (b.status === 'PENDING') pendingBookings++;
      else if (['ACCEPTED', 'IN_PROGRESS'].includes(b.status)) activeBookings++;
      else if (b.status === 'COMPLETED') {
        completedBookings++;
        totalEarnings += b.totalAmount || 0;
      } else if (['REJECTED', 'CANCELLED'].includes(b.status)) cancelledBookings++;
    });

    const netEarnings = Math.round(totalEarnings * 0.9);

    // Upcoming schedule (active bookings)
    const upcomingSchedule = await Booking.find({
      providerId: profile._id,
      status: { $in: ['ACCEPTED', 'IN_PROGRESS'] },
    })
      .populate('serviceId', 'name')
      .populate({
        path: 'customerId',
        populate: { path: 'userId', select: 'fullName phone' },
      })
      .sort({ bookingDate: 1 })
      .limit(5)
      .lean();

    // Recent notifications
    const recentNotifications = await Notification.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    return successResponse(res, 'Provider dashboard stats retrieved', {
      metrics: {
        totalBookings,
        pendingBookings,
        activeBookings,
        completedBookings,
        cancelledBookings,
        totalEarnings,
        netEarnings,
      },
      verificationStatus: profile.verificationStatus,
      isAvailable: profile.isAvailable,
      upcomingSchedule,
      recentNotifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Haversine distance formula between two lat/lon pairs
 * Returns distance in kilometers (rounded to 1 decimal place)
 */
export function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 === undefined || lat1 === null || lat1 === '' ||
    lon1 === undefined || lon1 === null || lon1 === '' ||
    lat2 === undefined || lat2 === null || lat2 === '' ||
    lon2 === undefined || lon2 === null || lon2 === ''
  ) {
    return null;
  }
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);
  if (
    !Number.isFinite(nLat1) || !Number.isFinite(nLon1) ||
    !Number.isFinite(nLat2) || !Number.isFinite(nLon2) ||
    nLat1 < -90 || nLat1 > 90 || nLat2 < -90 || nLat2 > 90 ||
    nLon1 < -180 || nLon1 > 180 || nLon2 < -180 || nLon2 > 180
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth's mean radius in km
  const dLat = toRad(nLat2 - nLat1);
  const dLon = toRad(nLon2 - nLon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(nLat1)) * Math.cos(toRad(nLat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  return Math.round(dist * 10) / 10;
}

/**
 * Dynamic Visiting Charge calculation based on Haversine distance
 * Base fee for initial distance, plus per-km rate beyond threshold
 */
export function calculateVisitingCharge(distanceKm, baseCharge = 99, baseThresholdKm = 5, perKmRate = 12) {
  if (distanceKm === null || distanceKm === undefined) {
    return baseCharge;
  }
  if (distanceKm <= baseThresholdKm) {
    return baseCharge;
  }
  const extraKm = distanceKm - baseThresholdKm;
  return Math.round(baseCharge + extraKm * perKmRate);
}

// -------------------------------------------------------------
// 10. PUBLIC PROVIDER DIRECTORY & 10 KM SERVICE SEARCH (Feature 1)
// -------------------------------------------------------------

/**
 * GET /api/v1/providers/search?serviceId=...&latitude=...&longitude=...&radiusKm=10
 * Discovers verified, active providers offering a requested service within radiusKm (default 10 km).
 */
export const searchProviders = async (req, res, next) => {
  try {
    const {
      serviceId,
      latitude,
      longitude,
      lat,
      lng,
      lon,
      radiusKm = '10',
      page = '1',
      limit = '20',
      pincode,
    } = req.query;

    const rawLat = latitude ?? lat;
    const rawLon = longitude ?? lng ?? lon;

    if (rawLat === undefined || rawLon === undefined || rawLat === '' || rawLon === '') {
      return errorResponse(res, 'Customer latitude and longitude are required for 10 km service search', 400);
    }

    const userLat = Number(rawLat);
    const userLon = Number(rawLon);

    if (
      !Number.isFinite(userLat) || !Number.isFinite(userLon) ||
      userLat < -90 || userLat > 90 ||
      userLon < -180 || userLon > 180
    ) {
      return errorResponse(res, 'Invalid latitude or longitude coordinates', 400);
    }

    const radius = Number(radiusKm);
    if (!Number.isFinite(radius) || radius <= 0 || radius > 100) {
      return errorResponse(res, 'radiusKm must be a positive number up to 100', 400);
    }

    // Resolve eligible provider IDs offering the requested service
    let serviceObj = null;
    let servicePriceMap = new Map();
    let eligibleProviderIdsByService = null;

    if (serviceId) {
      if (!mongoose.Types.ObjectId.isValid(serviceId)) {
        return errorResponse(res, 'Invalid serviceId parameter', 400);
      }
      serviceObj = await Service.findById(serviceId).select('name slug basePrice durationMinutes').lean();
      if (!serviceObj) {
        return errorResponse(res, 'Requested service not found', 404);
      }

      const offeredServices = await ProviderService.find({
        serviceId: serviceObj._id,
        isActive: true,
      }).lean();

      eligibleProviderIdsByService = new Set();
      for (const ps of offeredServices) {
        const pidStr = ps.providerId.toString();
        eligibleProviderIdsByService.add(pidStr);
        servicePriceMap.set(pidStr, {
          providerServiceId: ps._id.toString(),
          serviceId: serviceObj._id.toString(),
          serviceName: serviceObj.name,
          fixedPrice: ps.customPrice ?? ps.fixedPrice ?? serviceObj.basePrice,
          estimatedDurationMinutes: ps.estimatedDurationMinutes || serviceObj.durationMinutes || 60,
        });
      }
    }

    const query = {
      verificationStatus: 'APPROVED',
      isAvailable: true,
    };

    if (eligibleProviderIdsByService) {
      const idArray = [...eligibleProviderIdsByService].map((id) => new mongoose.Types.ObjectId(id));
      query.$or = [
        { _id: { $in: idArray } },
        ...(serviceObj ? [{ serviceIds: serviceObj._id }] : []),
      ];
    }

    if (pincode) {
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { servicePincode: pincode },
            { 'serviceAreas.pincode': pincode },
            { 'currentLocation.pincode': pincode },
          ],
        },
      ];
    }

    const candidates = await ProviderProfile.find(query)
      .select('-documents -verifiedByAdminId -verificationNotes -rejectionReason -permanentAddress')
      .populate('userId', 'fullName avatarUrl accountStatus')
      .populate('categoryIds', 'name slug')
      .lean();

    const matched = [];
    const seenIds = new Set();

    for (const p of candidates) {
      const pid = p._id.toString();
      if (seenIds.has(pid)) continue;

      // Require active User account and APPROVED verification status
      if (p.userId?.accountStatus !== 'ACTIVE' || p.verificationStatus !== 'APPROVED') {
        continue;
      }

      const provLat = p.currentLocation?.latitude;
      const provLon = p.currentLocation?.longitude;
      const distanceKm = calculateHaversineDistanceKm(userLat, userLon, provLat, provLon);

      // Exclude providers without valid coordinates or outside radius
      if (distanceKm === null || distanceKm > radius) {
        continue;
      }

      // Respect provider's own configured service radius if set and stricter than default?
      // PRD states: "Distance is less than or equal to 10 km. Provider's existing service-area and availability restrictions are respected where applicable."
      if (typeof p.serviceRadiusKm === 'number' && p.serviceRadiusKm > 0 && distanceKm > p.serviceRadiusKm) {
        continue;
      }

      seenIds.add(pid);

      const visitingCharge = calculateVisitingCharge(
        distanceKm,
        p.baseVisitingCharge || 99,
        5,
        p.perKmCharge || 12
      );

      const publicProvider = toPublicProviderDTO(p);
      matched.push({
        ...publicProvider,
        distanceKm,
        distanceFormatted: `${distanceKm} km away`,
        visitingCharge,
        visitingChargeFormatted: `₹${visitingCharge}`,
        matchedService: servicePriceMap.get(pid) || (serviceObj ? {
          serviceId: serviceObj._id.toString(),
          serviceName: serviceObj.name,
          fixedPrice: serviceObj.basePrice,
          estimatedDurationMinutes: serviceObj.durationMinutes || 60,
        } : null),
      });
    }

    // Sorting: 1. Distance asc, 2. Rating desc, 3. Stable provider ID asc
    matched.sort((a, b) => {
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      const ratingDiff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
      if (ratingDiff !== 0) return ratingDiff;
      return a.id.localeCompare(b.id);
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const start = (pageNum - 1) * limitNum;
    const paged = matched.slice(start, start + limitNum);

    return successResponse(
      res,
      matched.length > 0
        ? 'Nearby verified providers retrieved'
        : `No verified providers are currently available within ${radius} km for this service.`,
      paged,
      200,
      {
        total: matched.length,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(matched.length / limitNum),
        radiusKm: radius,
        serviceId: serviceId || null,
      }
    );
  } catch (error) {
    next(error);
  }
};

export const getNearbyProviders = async (req, res, next) => {
  try {
    const {
      pincode,
      category,
      search,
      serviceId,
      latitude,
      longitude,
      lat,
      lng,
      lon,
      maxDistanceKm,
      minRating,
      sortBy,
    } = req.query;

    const rawLat = latitude ?? lat;
    const rawLon = longitude ?? lng ?? lon;
    const userLat = rawLat !== undefined && rawLat !== '' ? Number(rawLat) : NaN;
    const userLon = rawLon !== undefined && rawLon !== '' ? Number(rawLon) : NaN;
    const hasCoordinates = Number.isFinite(userLat) && Number.isFinite(userLon);

    const filter = {
      verificationStatus: 'APPROVED',
      isAvailable: true,
    };

    const conditions = [];

    if (serviceId && mongoose.Types.ObjectId.isValid(serviceId)) {
      const psDocs = await ProviderService.find({ serviceId, isActive: true }).select('providerId').lean();
      const pids = psDocs.map((d) => d.providerId);
      conditions.push({
        $or: [{ _id: { $in: pids } }, { serviceIds: serviceId }],
      });
    }

    if (pincode) {
      conditions.push({
        $or: [
          { servicePincode: pincode },
          { 'serviceAreas.pincode': pincode },
          { 'currentLocation.pincode': pincode },
        ],
      });
    }

    if (search) {
      const searchRe = new RegExp(search, 'i');
      const [matchingCats, matchingServices] = await Promise.all([
        Category.find({ name: searchRe }).select('_id').lean(),
        Service.find({ $or: [{ name: searchRe }, { description: searchRe }], isActive: true }).select('_id').lean(),
      ]);
      const matchingCatIds = matchingCats.map((c) => c._id);
      const matchingServiceIds = matchingServices.map((s) => s._id);

      let psBySearchPids = [];
      if (matchingServiceIds.length > 0 || matchingCatIds.length > 0) {
        const psSearchDocs = await ProviderService.find({
          isActive: true,
          $or: [
            ...(matchingServiceIds.length > 0 ? [{ serviceId: { $in: matchingServiceIds } }] : []),
            ...(matchingCatIds.length > 0 ? [{ categoryId: { $in: matchingCatIds } }] : []),
          ],
        })
          .select('providerId')
          .lean();
        psBySearchPids = psSearchDocs.map((d) => d.providerId);
      }

      conditions.push({
        $or: [
          { fullName: { $regex: search, $options: 'i' } },
          { businessName: { $regex: search, $options: 'i' } },
          { bio: { $regex: search, $options: 'i' } },
          { primaryCategory: { $regex: search, $options: 'i' } },
          { skills: { $in: [searchRe] } },
          ...(psBySearchPids.length > 0 ? [{ _id: { $in: psBySearchPids } }] : []),
          ...(matchingServiceIds.length > 0 ? [{ serviceIds: { $in: matchingServiceIds } }] : []),
          ...(matchingCatIds.length > 0 ? [{ categoryIds: { $in: matchingCatIds } }] : []),
        ],
      });
    }

    if (category) {
      const isCatId = mongoose.Types.ObjectId.isValid(category);
      const catDoc = await Category.findOne({
        $or: [
          ...(isCatId ? [{ _id: category }] : []),
          { slug: category },
          { name: { $regex: `^${category}$`, $options: 'i' } },
        ],
      }).lean();

      const catFilterOr = [{ primaryCategory: { $regex: category, $options: 'i' } }];
      if (catDoc) {
        catFilterOr.push({ categoryIds: catDoc._id });
        catFilterOr.push({ primaryCategory: { $regex: catDoc.name, $options: 'i' } });
        const psCatDocs = await ProviderService.find({
          categoryId: catDoc._id,
          isActive: true,
        })
          .select('providerId')
          .lean();
        if (psCatDocs.length > 0) {
          catFilterOr.push({ _id: { $in: psCatDocs.map((d) => d.providerId) } });
        }
      }

      conditions.push({ $or: catFilterOr });
    }

    if (minRating) {
      conditions.push({ ratingAverage: { $gte: Number(minRating) || 0 } });
    }

    if (conditions.length > 0) {
      filter.$and = conditions;
    }

    const rawProviders = await ProviderProfile.find(filter)
      .select('-documents -verifiedByAdminId -verificationNotes -rejectionReason -permanentAddress')
      .populate('userId', 'fullName avatarUrl accountStatus')
      .populate('categoryIds', 'name slug')
      .populate('serviceIds', 'name slug basePrice')
      .lean();

    // Only keep ACTIVE users and map active ProviderServices + Haversine distance
    const activeProviders = rawProviders.filter((p) => !p.userId || p.userId.accountStatus === 'ACTIVE');
    const providerIds = activeProviders.map((p) => p._id);
    const activeServices = await ProviderService.find({
      providerId: { $in: providerIds },
      isActive: true,
    })
      .populate({ path: 'serviceId', populate: { path: 'categoryId', select: 'name slug' } })
      .lean();

    const servicesByProvider = new Map();
    for (const ps of activeServices) {
      const k = ps.providerId.toString();
      if (!servicesByProvider.has(k)) servicesByProvider.set(k, []);
      servicesByProvider.get(k).push({
        ...ps,
        id: ps._id.toString(),
        service: ps.serviceId ? { ...ps.serviceId, id: ps.serviceId._id?.toString(), category: ps.serviceId.categoryId } : null,
      });
    }

    let providers = activeProviders.map((p) => {
      const provLat = p.currentLocation?.latitude;
      const provLon = p.currentLocation?.longitude;

      let distanceKm = null;
      let visitingCharge = p.baseVisitingCharge || 99;

      if (hasCoordinates) {
        distanceKm = calculateHaversineDistanceKm(userLat, userLon, provLat, provLon);
        if (distanceKm !== null) {
          visitingCharge = calculateVisitingCharge(
            distanceKm,
            p.baseVisitingCharge || 99,
            5,
            p.perKmCharge || 12
          );
        }
      }

      const publicObj = toPublicProviderDTO(p);
      return {
        ...publicObj,
        services: servicesByProvider.get(publicObj.id) || [],
        distanceKm,
        distanceFormatted: distanceKm !== null ? `${distanceKm} km away` : null,
        visitingCharge,
        visitingChargeFormatted: `₹${visitingCharge}`,
      };
    });

    // Distance filtering if requested
    const maxRadius = parseFloat(maxDistanceKm);
    if (!isNaN(maxRadius) && hasCoordinates) {
      providers = providers.filter((p) => p.distanceKm !== null && p.distanceKm <= maxRadius);
    }

    // Sorting: distance asc -> rating desc -> id asc
    if (sortBy === 'distance' || (hasCoordinates && !sortBy)) {
      providers.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) {
          const rDiff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
          return rDiff !== 0 ? rDiff : a.id.localeCompare(b.id);
        }
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
        const rDiff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
        return rDiff !== 0 ? rDiff : a.id.localeCompare(b.id);
      });
    } else if (sortBy === 'rating') {
      providers.sort((a, b) => (b.ratingAverage || 0) - (a.ratingAverage || 0));
    } else if (sortBy === 'experience') {
      providers.sort((a, b) => (b.experienceYears || 0) - (a.experienceYears || 0));
    }

    return successResponse(res, 'Nearby providers retrieved', providers);
  } catch (error) {
    next(error);
  }
};

export const getProviderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { latitude, longitude, lat, lng, lon } = req.query;

    const rawLat = latitude ?? lat;
    const rawLon = longitude ?? lng ?? lon;
    const userLat = rawLat !== undefined && rawLat !== '' ? Number(rawLat) : NaN;
    const userLon = rawLon !== undefined && rawLon !== '' ? Number(rawLon) : NaN;
    const hasCoordinates = Number.isFinite(userLat) && Number.isFinite(userLon);

    let provider = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      provider = await ProviderProfile.findById(id)
        .select('-documents -verifiedByAdminId -verificationNotes -rejectionReason -permanentAddress')
        .populate('userId', 'fullName avatarUrl accountStatus')
        .populate('categoryIds')
        .lean();
    }

    if (!provider) {
      return errorResponse(res, 'Provider not found', 404);
    }

    // Offered services & customer reviews
    const [rawServices, reviews] = await Promise.all([
      ProviderService.find({
        providerId: provider._id,
        isActive: true,
      })
        .populate({ path: 'serviceId', populate: { path: 'categoryId', select: 'name slug' } })
        .lean(),
      Review.find({
        providerId: provider._id,
        reviewDirection: { $in: ['CUSTOMER_TO_PROVIDER', null] },
      })
        .populate('customerId', 'fullName')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    const services = rawServices.map((ps) => ({
      ...ps,
      id: ps._id.toString(),
      service: ps.serviceId
        ? { ...ps.serviceId, id: ps.serviceId._id?.toString(), category: ps.serviceId.categoryId }
        : null,
    }));

    const provLat = provider.currentLocation?.latitude;
    const provLon = provider.currentLocation?.longitude;

    let distanceKm = null;
    let visitingCharge = provider.baseVisitingCharge || 99;

    if (hasCoordinates) {
      distanceKm = calculateHaversineDistanceKm(userLat, userLon, provLat, provLon);
      if (distanceKm !== null) {
        visitingCharge = calculateVisitingCharge(
          distanceKm,
          provider.baseVisitingCharge || 99,
          5,
          provider.perKmCharge || 12
        );
      }
    }

    const publicObj = toPublicProviderDTO(provider);
    publicObj.services = services;
    publicObj.reviews = reviews.map((r) => ({
      ...r,
      id: r._id.toString(),
      customer: r.customerId ? { fullName: r.customerId.fullName } : null,
    }));
    publicObj.distanceKm = distanceKm;
    publicObj.distanceFormatted = distanceKm !== null ? `${distanceKm} km away` : null;
    publicObj.visitingCharge = visitingCharge;
    publicObj.visitingChargeFormatted = `₹${visitingCharge}`;
    publicObj.isEligibleForBooking =
      provider.verificationStatus === 'APPROVED' &&
      provider.isAvailable !== false &&
      (!provider.userId || provider.userId.accountStatus === 'ACTIVE');

    return successResponse(res, 'Provider details retrieved', publicObj);
  } catch (error) {
    next(error);
  }
};
