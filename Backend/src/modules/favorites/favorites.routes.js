import { Router } from 'express';
import {
  getFavorites,
  addFavorite,
  removeFavorite,
} from './favorites.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';

const router = Router();

// Strictly authenticated CUSTOMER ownership
router.use(authenticateToken, requireRole('CUSTOMER'));

router.get('/', getFavorites);
router.post('/', addFavorite);
router.delete('/:providerId', removeFavorite);

export default router;
