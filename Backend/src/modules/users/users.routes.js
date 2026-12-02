import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  deleteAccount,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  getCurrentLocation,
  updateCurrentLocation,
  getPermanentAddress,
  updatePermanentAddress,
} from './users.controller.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Profile endpoints
router.get('/me', getProfile);
router.patch('/me', updateProfile);
router.get('/profile', getProfile);
router.patch('/profile', updateProfile);
router.delete('/account', deleteAccount);

// Location endpoints (current detected location vs separate permanent address)
router.get('/location', getCurrentLocation);
router.put('/location', updateCurrentLocation);
router.patch('/location', updateCurrentLocation);
router.post('/location', updateCurrentLocation);

router.get('/permanent-address', getPermanentAddress);
router.put('/permanent-address', updatePermanentAddress);
router.patch('/permanent-address', updatePermanentAddress);

// Address endpoints
router.get('/me/addresses', getAddresses);
router.post('/me/addresses', addAddress);
router.patch('/me/addresses/:id', updateAddress);
router.delete('/me/addresses/:id', deleteAddress);

// Aliases for backwards compatibility with existing UI
router.get('/addresses', getAddresses);
router.post('/addresses', addAddress);
router.patch('/addresses/:id', updateAddress);
router.delete('/addresses/:id', deleteAddress);

export default router;
