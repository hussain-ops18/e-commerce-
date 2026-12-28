import { Router } from 'express';
import {
  createPromotion,
  deletePromotion,
  listActivePromotions,
  listPromotionsAdmin,
  togglePromotionStatus,
  updatePromotion,
  validatePromoCode,
} from '../controllers/promotionController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/active', listActivePromotions);
router.post('/validate', validatePromoCode);

router.get('/', protect, requireRole('admin'), requireAdminVault, listPromotionsAdmin);
router.post('/', protect, requireRole('admin'), requireAdminVault, createPromotion);
router.put('/:id', protect, requireRole('admin'), requireAdminVault, updatePromotion);
router.patch('/:id/toggle', protect, requireRole('admin'), requireAdminVault, togglePromotionStatus);
router.delete('/:id', protect, requireRole('admin'), requireAdminVault, deletePromotion);

export default router;
