import { Router } from 'express';
import {
  getAdminSettings,
  getPublicSettings,
  undoSettingsSection,
  updateSettings,
} from '../controllers/settingsController.js';
import { protect, requireAdminVault, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/public', getPublicSettings);
router.get('/admin', protect, requireRole('admin'), requireAdminVault, getAdminSettings);
router.put('/', protect, requireRole('admin'), requireAdminVault, updateSettings);
router.post('/undo', protect, requireRole('admin'), requireAdminVault, undoSettingsSection);

export default router;
