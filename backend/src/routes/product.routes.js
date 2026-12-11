import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { allowRoles } from '../middleware/role.js';
import {
  listProducts, getProduct, myProducts,
  createProduct, updateProduct, deleteProduct
} from '../controllers/product.controller.js';

const router = Router();

router.get('/', listProducts);
router.get('/mine/list', auth, allowRoles('seller', 'admin'), myProducts); // before /:id
router.get('/:id', getProduct);
router.post('/', auth, allowRoles('seller', 'admin'), createProduct);
router.put('/:id', auth, allowRoles('seller', 'admin'), updateProduct);
router.delete('/:id', auth, allowRoles('seller', 'admin'), deleteProduct);

export default router;