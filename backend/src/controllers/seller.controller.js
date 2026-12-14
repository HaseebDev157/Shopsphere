import { supabase } from '../config/supabase.js';

// GET /api/seller/stats

export async function getSellerStats(req, res) {
  const sellerId = req.user.id;

  const [products, lowStock, items] = await Promise.all([
    supabase.from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId),

    supabase.from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('is_active', true)
      .lte('stock', 5),

    supabase.from('order_items')
      .select('order_id, quantity, price, status, orders(status)')
      .eq('seller_id', sellerId)
  ]);

  const failed = [products, lowStock, items].find(r => r.error);
  if (failed) {
    return res.status(500).json({ message: failed.error.message });
  }

  const orderIds = new Set();
  let revenue = 0;

  let pendingCount = 0;
  let processingCount = 0;
  let shippedCount = 0;
  let deliveredCount = 0;

  for (const item of items.data || []) {
    if (item.orders && item.orders.status !== 'cancelled') {
      orderIds.add(item.order_id);
      revenue += Number(item.price) * Number(item.quantity);

      const status = String(item.status || 'pending').toLowerCase();

      if (status === 'pending') pendingCount++;
      if (status === 'processing') processingCount++;
      if (status === 'shipped') shippedCount++;
      if (status === 'delivered') deliveredCount++;
    }
  }

  res.json({
    productCount: products.count || 0,
    orderCount: orderIds.size,
    revenue,
    lowStockCount: lowStock.count || 0,
    pendingCount,
    processingCount,
    shippedCount,
    deliveredCount
  });
}


// GET /api/seller/orders  (only this seller's items, grouped by order, newest first)
export async function getSellerOrders(req, res) {
  const sellerId = req.user.id;

  const { data: items, error } = await supabase
    .from('order_items')
    .select(
      'id, order_id, quantity, price, product_id, status, products(name), ' +
      'orders(id, status, created_at, shipping_address, phone, customer_id)'
    )
    .eq('seller_id', sellerId)
    .limit(500);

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
      const customerName = namesById.get(order.customer_id) || '';
      groups.set(order.id, {
        orderId: order.id,
        order_id: order.id,
        status: order.status,
        createdAt: order.created_at,
        customerName,
        customer_name: customerName,
        shippingAddress: order.shipping_address || '',
        shipping_address: order.shipping_address || '',
        phone: order.phone || '',
        items: []
      });
    }

    const productName = item.products ? item.products.name : '';
    groups.get(order.id).items.push({
      id: item.id,
      itemId: item.id,
      productId: item.product_id,
      product_id: item.product_id,
      productName,
      product_name: productName,
      name: productName,
      quantity: item.quantity,
      price: item.price,
      status: item.status || 'pending'
    });
  }

  const result = [...groups.values()].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json(result);
}

// PUT /api/seller/order-items/:id/status   body: { status: 'shipped' | 'delivered' }
export async function updateSellerOrderItemStatus(req, res) {
  const status = String(req.body?.status || '').toLowerCase();
  if (!['processing', 'shipped', 'delivered'].includes(status)) {
    return res.status(400).json({
        message: 'Status must be processing, shipped or delivered'
    });
  }

  const { data: item, error } = await supabase
    .from('order_items')
    .select('id, seller_id')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!item) return res.status(404).json({ message: 'Order item not found' });
  if (item.seller_id !== req.user.id) {
    return res.status(403).json({ message: 'You can only update your own order items' });
  }

  const { data, error: rpcError } = await supabase.rpc('update_seller_order_item_status', {
    p_item_id: item.id,
    p_seller_id: req.user.id,
    p_status: status
  });

  if (rpcError) {
    // P0001 = a rule we raised in the database function (for example, order cancelled)
    const code = rpcError.code === 'P0001' ? 400 : 500;
    return res.status(code).json({ message: rpcError.message });
  }

  res.json({ message: `Order item marked ${status}`, status, order: data });
}



// GET /api/seller/analytics
export async function getSellerAnalytics(req, res) {
  const sellerId = req.user.id;

  try {
    const { data: items, error } = await supabase
      .from('order_items')
      .select(`
        quantity,
        price,
        status,
        orders!inner(created_at, status)
      `)
      .eq('seller_id', sellerId)
      .eq('status', 'delivered')
      .neq('orders.status', 'cancelled');

    if (error) {
      return res.status(500).json({ message: error.message });
    }
const totalRevenue = (items || []).reduce(
    (total, item) =>
        total + Number(item.price) * Number(item.quantity),
    0
);
    const today = new Date();
    const dailyRevenue = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);

      const day = date.toISOString().slice(0, 10);

      const revenue = (items || [])
        .filter(item =>
          item.orders?.created_at?.slice(0, 10) === day
        )
        .reduce(
          (total, item) =>
            total + Number(item.price) * Number(item.quantity),
          0
        );

      dailyRevenue.push({ date: day, revenue });
    }

    res.json({
    dailyRevenue,
    totalRevenue
});

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
