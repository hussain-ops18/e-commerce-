import { Router } from 'express';
import { fetchExternalImage, uploadImage } from '../controllers/uploadController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';
import { uploadMiddleware } from '../utils/upload.js';

const router = Router();

router.post(
  '/',
  protect,
  requireRole('admin'),
  requireAdminVault,
  uploadMiddleware.single('image'),
  uploadImage
);
router.post('/fetch-url', protect, requireRole('admin'), requireAdminVault, fetchExternalImage);

export default router;
