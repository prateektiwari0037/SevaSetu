import { Router } from 'express';
import {
  getMyProviderProfile,
  updateMyProviderProfile,
  uploadProfilePhoto,
  getVerificationStatus,
  submitVerification,
  getProviderServices,
  addProviderService,
  updateProviderService,
  deleteProviderService,
  getAvailability,
  updateAvailability,
  getMyBookings,
  getEarnings,
  getProviderReviews,
  getDashboardStats,
  uploadPortfolioImage,
  deletePortfolioImage,
  searchProviders,
  getNearbyProviders,
  getProviderById,
} from './providers.controller.js';
import {
  authenticateToken,
  requireAuthenticatedProvider,
  requireActiveVerifiedProvider,
} from '../../middleware/auth.js';
import { upload, uploadImage5MB } from '../../middleware/upload.js';

const router = Router();

// Conditional upload middleware that supports both multipart/form-data and JSON
const uploadIfMultipart = (fieldName) => (req, res, next) => {
  if (req.is && req.is('multipart/form-data')) {
    return upload.single(fieldName)(req, res, next);
  }
  next();
};

// Public discovery routes (must come before /:id)
router.get('/search', searchProviders);
router.get('/nearby', getNearbyProviders);

// Verification Desk & Identity Profile (accessible to authenticated providers even before approval)
router.get('/me', authenticateToken, requireAuthenticatedProvider, getMyProviderProfile);
router.patch('/me', authenticateToken, requireAuthenticatedProvider, updateMyProviderProfile);
router.get('/profile/me', authenticateToken, requireAuthenticatedProvider, getMyProviderProfile);
router.patch('/profile/me', authenticateToken, requireAuthenticatedProvider, updateMyProviderProfile);
router.post('/me/photo', authenticateToken, requireAuthenticatedProvider, uploadImage5MB.single('photo'), uploadProfilePhoto);

router.get('/me/verification', authenticateToken, requireAuthenticatedProvider, getVerificationStatus);
router.post('/me/verification', authenticateToken, requireAuthenticatedProvider, uploadIfMultipart('document'), submitVerification);
router.get('/verification/status', authenticateToken, requireAuthenticatedProvider, getVerificationStatus);
router.post('/documents', authenticateToken, requireAuthenticatedProvider, uploadIfMultipart('document'), submitVerification);

// Operational Provider Routes (STRICTLY RESTRICTED UNTIL ADMIN APPROVAL + ACTIVE ACCOUNT)
router.get('/me/services', authenticateToken, requireActiveVerifiedProvider, getProviderServices);
router.post('/me/services', authenticateToken, requireActiveVerifiedProvider, addProviderService);
router.patch('/me/services/:id', authenticateToken, requireActiveVerifiedProvider, updateProviderService);
router.delete('/me/services/:id', authenticateToken, requireActiveVerifiedProvider, deleteProviderService);
router.get('/services/my', authenticateToken, requireActiveVerifiedProvider, getProviderServices);
router.post('/services/my', authenticateToken, requireActiveVerifiedProvider, addProviderService);
router.patch('/services/my/:id', authenticateToken, requireActiveVerifiedProvider, updateProviderService);
router.delete('/services/my/:id', authenticateToken, requireActiveVerifiedProvider, deleteProviderService);

router.get('/me/availability', authenticateToken, requireActiveVerifiedProvider, getAvailability);
router.put('/me/availability', authenticateToken, requireActiveVerifiedProvider, updateAvailability);
router.patch('/me/availability', authenticateToken, requireActiveVerifiedProvider, updateAvailability);
router.patch('/availability/my', authenticateToken, requireActiveVerifiedProvider, updateAvailability);

router.get('/me/bookings', authenticateToken, requireActiveVerifiedProvider, getMyBookings);
router.get('/bookings/my', authenticateToken, requireActiveVerifiedProvider, getMyBookings);

router.get('/me/earnings', authenticateToken, requireActiveVerifiedProvider, getEarnings);
router.get('/earnings/my', authenticateToken, requireActiveVerifiedProvider, getEarnings);
router.get('/earnings', authenticateToken, requireActiveVerifiedProvider, getEarnings);
router.get('/me/reviews', authenticateToken, requireActiveVerifiedProvider, getProviderReviews);
router.get('/reviews/my', authenticateToken, requireActiveVerifiedProvider, getProviderReviews);

router.get('/me/dashboard', authenticateToken, requireActiveVerifiedProvider, getDashboardStats);
router.get('/dashboard', authenticateToken, requireActiveVerifiedProvider, getDashboardStats);
router.post('/me/portfolio', authenticateToken, requireActiveVerifiedProvider, uploadIfMultipart('image'), uploadPortfolioImage);
router.delete('/me/portfolio/:id', authenticateToken, requireActiveVerifiedProvider, deletePortfolioImage);

// Public Provider Detail by ID (must be last)
router.get('/:id', getProviderById);

export default router;
