import { supabase } from '../config/supabase.js';

export async function getSellerStats(req, res) {
  const sellerId = req.user.id;

  const { count: productCount, error: productsError } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', sellerId);
  if (productsError) return res.status(500).json({ message: productsError.message });

  const { count: lowStockCount, error: lowStockError } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', sellerId)
    .eq('is_active', true)
    .lte('stock', 5);
  if (lowStockError) return res.status(500).json({ message: lowStockError.message });

  const { data: items, error: itemsError } = await supabase
    .from('order_items')
    .select('order_id, quantity, price, orders(status)')
    .eq('seller_id', sellerId);
  if (itemsError) return res.status(500).json({ message: itemsError.message });

  const orderIds = new Set();
  let revenue = 0;
  for (const item of items || []) {
    if (item.orders && item.orders.status !== 'cancelled') {
      orderIds.add(item.order_id);
      revenue += Number(item.price) * Number(item.quantity);
    }
  }

  res.json({
    productCount: productCount || 0,
    orderCount: orderIds.size,
    revenue,
    lowStockCount: lowStockCount || 0
  });
}

export async function getSellerOrders(req, res) {
  const sellerId = req.user.id;

  const { data: items, error } = await supabase
    .from('order_items')
    .select('id, order_id, quantity, price, product_id, status, products(name), orders(id, status, shipping_address, phone, customer_id)')
    .eq('seller_id', sellerId)
    .order('order_id', { ascending: false });

  if (error) return res.status(500).json({ message: error.message });

  const customerIds = [...new Set((items || [])
    .map((item) => item.orders && item.orders.customer_id)
    .filter(Boolean))];
  let profiles = [];
  if (customerIds.length) {
    const { data, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', customerIds);
    if (profilesError) return res.status(500).json({ message: profilesError.message });
    profiles = data || [];
  }

  const namesById = new Map(profiles.map((profile) => [profile.id, profile.full_name]));
  const groups = new Map();

  for (const item of items || []) {
    const order = item.orders;
    if (!order) continue;
    if (!groups.has(order.id)) {
      groups.set(order.id, {
        orderId: order.id,
        order_id: order.id,
        status: order.status,
        customerName: namesById.get(order.customer_id) || '',
        customer_name: namesById.get(order.customer_id) || '',
        shippingAddress: order.shipping_address || '',
        shipping_address: order.shipping_address || '',
        phone: order.phone || '',
        items: []
      });
    }
    groups.get(order.id).items.push({
      id: item.id,
      itemId: item.id,
      productId: item.product_id,
      product_id: item.product_id,
      productName: item.products ? item.products.name : '',
      product_name: item.products ? item.products.name : '',
      name: item.products ? item.products.name : '',
      quantity: item.quantity,
      price: item.price,
      status: item.status || 'pending'
    });
  }

  res.json([...groups.values()]);
}

export async function updateSellerOrderItemStatus(req, res) {
  const status = String(req.body.status || '').toLowerCase();
  if (!['shipped', 'delivered'].includes(status)) {
    return res.status(400).json({ message: 'Status must be shipped or delivered' });
  }

  const { data: item, error } = await supabase
    .from('order_items')
    .select('id, seller_id, status')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!item) return res.status(404).json({ message: 'Order item not found' });
  if (item.seller_id !== req.user.id) {
    return res.status(403).json({ message: 'You can only update your own order items' });
  }

  if (item.status === 'delivered' && status !== 'delivered') {
    return res.status(400).json({ message: 'A delivered item cannot be changed back' });
  }

  const { data, error: rpcError } = await supabase.rpc('update_seller_order_item_status', {
    p_item_id: String(item.id),
    p_seller_id: String(req.user.id),
    p_status: status
  });
  if (rpcError) return res.status(500).json({ message: rpcError.message });

  res.json({ message: `Order item marked ${status}`, status, order: data });
}
