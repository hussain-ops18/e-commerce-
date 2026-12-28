import { Router } from 'express';
import {
  cancelMyOrder,
  confirmPaymentSessionAdmin,
  createOrder,
  createPaymentSession,
  getAllOrdersAdmin,
  getMyOrders,
  getOrderById,
  getPaymentSessionStatus,
  listActivePaymentSessionsAdmin,
  trackOrderPublic,
  updateOrderStatusAdmin,
} from '../controllers/orderController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/track', trackOrderPublic);
router.get('/my', protect, getMyOrders);
router.post('/', protect, createOrder);

router.post('/payment-session', protect, createPaymentSession);
router.get(
  '/payment-sessions/active',
  protect,
  requireRole('admin'),
  requireAdminVault,
  listActivePaymentSessionsAdmin
);
router.get('/payment-session/:sessionId', protect, getPaymentSessionStatus);
router.post(
  '/payment-session/:sessionId/confirm',
  protect,
  requireRole('admin'),
  requireAdminVault,
  confirmPaymentSessionAdmin
);

router.get('/', protect, requireRole('admin'), requireAdminVault, getAllOrdersAdmin);
router.get('/:id', protect, getOrderById);
router.patch('/:id/cancel', protect, cancelMyOrder);
router.patch('/:id/status', protect, requireRole('admin'), requireAdminVault, updateOrderStatusAdmin);

export default router;
