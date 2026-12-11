import { supabase } from '../config/supabase.js';

// Errors raised inside the database functions (P0001) are shown to the user
function sendRpcError(res, error) {
  const code = error.code === 'P0001' ? 400 : 500;
  res.status(code).json({ message: error.message });
}

// POST /api/orders   body: { shipping_address, phone }  (pays cash on delivery)
export async function placeOrder(req, res) {
  const address = String(req.body?.shipping_address || '').trim();
  const phone = String(req.body?.phone || '').trim();

  if (address.length < 5 || address.length > 300) {
    return res.status(400).json({ message: 'Please enter a valid shipping address' });
  }
  if (!/^[0-9+\-\s]{7,20}$/.test(phone)) {
    return res.status(400).json({ message: 'Please enter a valid phone number' });
  }

  const { data, error } = await supabase.rpc('place_order', {
    p_customer: req.user.id,
    p_address: address,
    p_phone: phone
  });
  if (error) return sendRpcError(res, error);
  // place_order returns the new order id
  res.status(201).json({ orderId: data });
}

// GET /api/orders/mine
export async function myOrders(req, res) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, total, status, payment_status, shipping_address, phone, created_at, ' +
      'order_items(id, quantity, price, status, products(name))'
    )
    .eq('customer_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
}

// PUT /api/orders/:id/cancel
export async function cancelOrder(req, res) {
  const { error } = await supabase.rpc('cancel_order', {
    p_order: req.params.id,
    p_customer: req.user.id
  });
  if (error) return sendRpcError(res, error);
  res.json({ message: 'Order cancelled' });
}