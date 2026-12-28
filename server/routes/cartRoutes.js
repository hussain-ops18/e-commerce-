import { Router } from 'express';
import {
  clearCart,
  getCart,
  getWishlist,
  mergeCart,
  toggleWishlist,
  updateCart,
} from '../controllers/cartController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.get('/cart', protect, getCart);
router.put('/cart', protect, updateCart);
router.post('/cart/merge', protect, mergeCart);
router.delete('/cart', protect, clearCart);

router.get('/wishlist', protect, getWishlist);
router.post('/wishlist/:productId', protect, toggleWishlist);

export default router;
