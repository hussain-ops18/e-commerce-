import { Router } from 'express';
import {
  addOrUpdateReview,
  autofillProductDetails,
  createProduct,
  deleteProduct,
  deleteReview,
  generateProduct3dModel,
  getProduct,
  listCategories,
  listProducts,
  updateProduct,
  updateProductStock,
} from '../controllers/productController.js';
import { optionalAuth, protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalAuth, listProducts);
router.get('/categories', optionalAuth, listCategories);
router.get('/:id', optionalAuth, getProduct);

router.post('/autofill', protect, requireRole('admin'), requireAdminVault, autofillProductDetails);
router.post('/generate-3d', protect, requireRole('admin'), requireAdminVault, generateProduct3dModel);
router.post('/', protect, requireRole('admin'), requireAdminVault, createProduct);
router.put('/:id', protect, requireRole('admin'), requireAdminVault, updateProduct);
router.patch('/:id/stock', protect, requireRole('admin'), requireAdminVault, updateProductStock);
router.delete('/:id', protect, requireRole('admin'), requireAdminVault, deleteProduct);

router.post('/:id/reviews', protect, addOrUpdateReview);
router.delete('/:id/reviews/:reviewId', protect, deleteReview);

export default router;
