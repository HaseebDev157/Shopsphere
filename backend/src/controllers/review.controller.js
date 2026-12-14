
import { supabase } from '../config/supabase.js';

// GET /api/reviews/:productId
export async function getProductReviews(req, res) {
    const { productId } = req.params;

    const { data, error } = await supabase
        .from('product_reviews')
        .select('id, rating, review, created_at, updated_at, customer_id, profiles(full_name)')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

    if (error) {
        return res.status(500).json({ message: error.message });
    }

    res.json(data || []);
}


// POST /api/reviews
export async function addReview(req, res) {
    if (req.user.role !== 'customer') {
        return res.status(403).json({
            message: 'Only customers can submit reviews'
        });
    }

    const productId = String(req.body?.product_id || '').trim();
    const rating = Number(req.body?.rating);
    const review = String(req.body?.review || '').trim();

    if (!productId) {
        return res.status(400).json({
            message: 'Product ID is required'
        });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
            message: 'Rating must be between 1 and 5'
        });
    }

    if (review.length > 1000) {
        return res.status(400).json({
            message: 'Review cannot exceed 1000 characters'
        });
    }

    // Verify that this customer received the product
    const { data: purchase, error: purchaseError } = await supabase
        .from('order_items')
        .select('id, orders!inner(customer_id)')
        .eq('product_id', productId)
        .eq('status', 'delivered')
        .eq('orders.customer_id', req.user.id)
        .limit(1);

    if (purchaseError) {
        return res.status(500).json({
            message: purchaseError.message
        });
    }

    if (!purchase || purchase.length === 0) {
        return res.status(403).json({
            message: 'You can only review products you have received'
        });
    }

    const { data, error } = await supabase
        .from('product_reviews')
        .insert({
            product_id: productId,
            customer_id: req.user.id,
            rating,
            review: review || null
        })
        .select()
        .single();

    if (error) {
        if (error.code === '23505') {
            return res.status(409).json({
                message: 'You have already reviewed this product'
            });
        }

        return res.status(500).json({
            message: error.message
        });
    }

    res.status(201).json({
        message: 'Review submitted successfully',
        review: data
    });
}


// PUT /api/reviews/:id
export async function updateReview(req, res) {
    if (req.user.role !== 'customer') {
        return res.status(403).json({
            message: 'Only customers can update reviews'
        });
    }

    const rating = Number(req.body?.rating);
    const review = String(req.body?.review || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
            message: 'Rating must be between 1 and 5'
        });
    }

    if (review.length > 1000) {
        return res.status(400).json({
            message: 'Review cannot exceed 1000 characters'
        });
    }

    const { data, error } = await supabase
        .from('product_reviews')
        .update({
            rating,
            review: review || null,
            updated_at: new Date().toISOString()
        })
        .eq('id', req.params.id)
        .eq('customer_id', req.user.id)
        .select()
        .maybeSingle();

    if (error) {
        return res.status(500).json({ message: error.message });
    }

    if (!data) {
        return res.status(404).json({
            message: 'Review not found or you are not its owner'
        });
    }

    res.json({
        message: 'Review updated successfully',
        review: data
    });
}

// GET /api/reviews/seller
export async function getSellerReviews(req, res) {
    if (req.user.role !== 'seller') {
        return res.status(403).json({
            message: 'Only sellers can view seller reviews'
        });
    }

    const { data, error } = await supabase
        .from('product_reviews')
        .select(`
            id,
            rating,
            review,
            created_at,
            updated_at,
            customer_id,
            profiles(full_name),
            products!inner(id, name, seller_id)
        `)
        .eq('products.seller_id', req.user.id)
        .order('created_at', { ascending: false });

    if (error) {
        return res.status(500).json({
            message: error.message
        });
    }

    res.json(data || []);
}

// GET /api/reviews/admin
export async function getAdminReviews(req, res) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Only admins can view all reviews'
        });
    }

    const { data, error } = await supabase
        .from('product_reviews')
        .select(`
            id,
            rating,
            review,
            created_at,
            updated_at,
            customer_id,
            profiles(full_name),
            products!inner(
                id,
                name,
                seller_id,
                seller:profiles!products_seller_id_fkey(full_name)
            )
        `)
        .order('created_at', { ascending: false });

    if (error) {
        return res.status(500).json({
            message: error.message
        });
    }

    res.json(data || []);
}