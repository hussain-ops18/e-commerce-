import { Router } from 'express';
import {
  getCustomerOrdersAdmin,
  listNewsletterAdmin,
  listUsersAdmin,
  subscribeNewsletter,
  updateUserAdmin,
} from '../controllers/adminUserController.js';
import { getAnalyticsAdmin } from '../controllers/analyticsController.js';
import { getAdminSecurityOverview } from '../controllers/authController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/newsletter/subscribe', subscribeNewsletter);

router.get('/newsletter', protect, requireRole('admin'), requireAdminVault, listNewsletterAdmin);
router.get('/analytics', protect, requireRole('admin'), requireAdminVault, getAnalyticsAdmin);
router.get('/users', protect, requireRole('admin'), requireAdminVault, listUsersAdmin);
router.get(
  '/users/:id/orders',
  protect,
  requireRole('admin'),
  requireAdminVault,
  getCustomerOrdersAdmin
);
router.patch('/users/:id', protect, requireRole('admin'), requireAdminVault, updateUserAdmin);
router.get(
  '/admin/security/overview',
  protect,
  requireRole('admin'),
  requireAdminVault,
  getAdminSecurityOverview
);

export default router;
