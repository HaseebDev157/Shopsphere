import { supabase } from '../config/supabase.js';

// GET my cart
export async function getCart(req, res) {
    const { data, error } = await supabase
        .from('cart_items')
        .select('id, quantity, products(id, name, price, stock, image_url, is_active)')
        .eq('user_id', req.user.id);

    if (error) return res.status(500).json({ message: error.message });
    res.json(data.filter((i) => i.products && i.products.is_active));
}

// POST add a product to my cart
export async function addToCart(req, res) {
    const { product_id } = req.body;
    const qty = Math.max(1, parseInt(req.body.quantity, 10) || 1);
    if (!product_id) return res.status(400).json({ message: 'product_id is required' });

    const { data: product } = await supabase
        .from('products')
        .select('id, stock, is_active, seller_id')
        .eq('id', product_id)
        .single();

    if (!product || !product.is_active) {
        return res.status(404).json({ message: 'Product not found' });
    }
    if (product.seller_id === req.user.id) {
        return res.status(400).json({ message: 'You cannot buy your own product' });
    }

    const { data: existing } = await supabase
        .from('cart_items')
        .select('id, quantity')
        .eq('user_id', req.user.id)
        .eq('product_id', product_id)
        .maybeSingle();

    const newQty = (existing ? existing.quantity : 0) + qty;
    if (newQty > product.stock) {
        return res.status(400).json({ message: `Only ${product.stock} in stock` });
    }

    const { error } = existing
        ? await supabase.from('cart_items').update({ quantity: newQty }).eq('id', existing.id)
        : await supabase.from('cart_items').insert({ user_id: req.user.id, product_id, quantity: qty });

    if (error) return res.status(500).json({ message: error.message });
    res.status(201).json({ message: 'Added to cart' });
}

// PUT change quantity of a cart item
export async function updateCartItem(req, res) {
    const qty = parseInt(req.body.quantity, 10);
    if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ message: 'Quantity must be 1 or more' });
    }

    const { data: item } = await supabase
        .from('cart_items')
        .select('id, products(stock)')
        .eq('id', req.params.id)
        .eq('user_id', req.user.id)
        .single();

    if (!item) return res.status(404).json({ message: 'Cart item not found' });
    if (qty > item.products.stock) {
        return res.status(400).json({ message: `Only ${item.products.stock} in stock` });
    }

    const { error } = await supabase.from('cart_items').update({ quantity: qty }).eq('id', item.id);
    if (error) return res.status(500).json({ message: error.message });
    res.json({ message: 'Updated' });
}

// DELETE remove a cart item
export async function removeCartItem(req, res) {
    const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('id', req.params.id)
        .eq('user_id', req.user.id);

    if (error) return res.status(500).json({ message: error.message });
    res.json({ message: 'Removed' });
}