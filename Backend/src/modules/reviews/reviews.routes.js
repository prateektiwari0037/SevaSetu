import { Router } from 'express';
import {
  submitReview,
  updateReview,
  getProviderReviews,
  getCustomerReviews,
  getBookingReviews,
  getMyReviews,
  replyToReview,
} from './reviews.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';

const router = Router();

router.get('/provider/:id', getProviderReviews);

router.use(authenticateToken);
router.post('/', requireRole('CUSTOMER', 'PROVIDER'), submitReview);
router.put('/:id', requireRole('CUSTOMER', 'PROVIDER'), updateReview);
router.get('/customer/:customerId', requireRole('CUSTOMER', 'PROVIDER', 'ADMIN'), getCustomerReviews);
router.get('/booking/:bookingId', getBookingReviews);
router.get('/my', getMyReviews);
router.get('/my-reviews', getMyReviews);
router.patch('/:id/reply', requireRole('PROVIDER'), replyToReview);

export default router;
