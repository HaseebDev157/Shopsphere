import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { allowRoles } from '../middleware/role.js';
import {
  getSellerStats,
  getSellerOrders,
  updateSellerOrderItemStatus
} from '../controllers/seller.controller.js';

const router = Router();

router.use(auth, allowRoles('seller'));
router.use((req, res, next) => {
  if (!req.user.is_approved) {
    return res.status(403).json({ message: 'Your seller account is not approved yet' });
  }
  next();
});
router.get('/stats', getSellerStats);
router.get('/orders', getSellerOrders);
router.put('/order-items/:id/status', updateSellerOrderItemStatus);

export default router;
