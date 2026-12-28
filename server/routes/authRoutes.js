import { Router } from 'express';
import {
  getMe,
  lockAdminVault,
  login,
  logout,
  register,
  updateAdminVaultSecurity,
  verifyAdminPin,
} from '../controllers/authController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

router.post('/admin/verify-pin', protect, requireRole('admin'), verifyAdminPin);
router.post('/admin/lock', protect, requireRole('admin'), lockAdminVault);
router.post(
  '/admin/security',
  protect,
  requireRole('admin'),
  requireAdminVault,
  updateAdminVaultSecurity
);

export default router;
