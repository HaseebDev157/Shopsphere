import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { placeOrder, myOrders, cancelOrder } from '../controllers/order.controller.js';

const router = Router();

router.post('/', auth, placeOrder);
router.get('/mine', auth, myOrders);
router.put('/:id/cancel', auth, cancelOrder);

export default router;
