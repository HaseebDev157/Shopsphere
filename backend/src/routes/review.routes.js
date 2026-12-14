import { Router } from 'express';

import { auth } from '../middleware/auth.js';

import {
    getProductReviews,
    addReview,
    getSellerReviews,
    getAdminReviews,
    updateReview
} from '../controllers/review.controller.js';

const router = Router();
// Get reviews for logged-in seller's products
router.get('/seller', auth, getSellerReviews);
router.get('/admin', auth, getAdminReviews);
// Get reviews for a product
router.get('/:productId', getProductReviews);

// Submit a review
router.post('/', auth, addReview);

// Update your own review
router.put('/:id', auth, updateReview);

export default router;