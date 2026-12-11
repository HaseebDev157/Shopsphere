import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { allowRoles } from '../middleware/role.js';
import {
  getAdminStats,
  getAdminUsers,
  updateUserRole,
  updateSellerApproval,
  getAdminProducts,
  setProductActive,
  getAdminOrders
} from '../controllers/admin.controller.js';

const router = Router();

router.use(auth, allowRoles('admin'));
router.get('/stats', getAdminStats);
router.get('/users', getAdminUsers);
router.put('/users/:id/role', updateUserRole);
router.put('/sellers/:id/approve', updateSellerApproval);
router.get('/products', getAdminProducts);
router.put('/products/:id/active', setProductActive);
router.get('/orders', getAdminOrders);

export default router;