import { supabase } from '../config/supabase.js';

export async function getAdminStats(req, res) {
  const { count: userCount, error: usersError } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  if (usersError) return res.status(500).json({ message: usersError.message });

  const { count: sellerPendingCount, error: pendingError } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'seller')
    .eq('is_approved', false);
  if (pendingError) return res.status(500).json({ message: pendingError.message });

  const { count: productCount, error: productsError } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true });
  if (productsError) return res.status(500).json({ message: productsError.message });

  const { count: orderCount, error: ordersError } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true });
  if (ordersError) return res.status(500).json({ message: ordersError.message });

  res.json({
    userCount: userCount || 0,
    sellerPendingCount: sellerPendingCount || 0,
    productCount: productCount || 0,
    orderCount: orderCount || 0
  });
}

export async function getAdminUsers(req, res) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, is_approved')
    .order('full_name', { ascending: true });

  if (error) return res.status(500).json({ message: error.message });
  res.json(data || []);
}

export async function updateUserRole(req, res) {
  const role = String(req.body?.role || '').trim().toLowerCase();
  if (!['customer', 'seller', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Role must be customer, seller, or admin' });
  }
  if (req.params.id === req.user.id && role !== 'admin') {
    return res.status(403).json({ message: 'You cannot remove your own admin role' });
  }

  const { data: target, error: targetError } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', req.params.id)
    .maybeSingle();
  if (targetError) return res.status(500).json({ message: targetError.message });
  if (!target) return res.status(404).json({ message: 'User not found' });

  const updates = { role };
  if (role !== 'seller') updates.is_approved = false;

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', req.params.id)
    .select('id, full_name, email, role, is_approved')
    .single();
  if (error) return res.status(500).json({ message: error.message });

  res.json(data);
}

export async function updateSellerApproval(req, res) {
  const approved = typeof req.body?.approved === 'boolean'
    ? req.body.approved
    : String(req.body?.status || '').toLowerCase() === 'approved';

  const { data: seller, error: sellerError } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', req.params.id)
    .maybeSingle();
  if (sellerError) return res.status(500).json({ message: sellerError.message });
  if (!seller) return res.status(404).json({ message: 'Seller not found' });
  if (seller.role !== 'seller') {
    return res.status(400).json({ message: 'This user is not a seller' });
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ is_approved: approved })
    .eq('id', req.params.id)
    .select('id, full_name, email, role, is_approved')
    .single();
  if (error) return res.status(500).json({ message: error.message });

  res.json(data);
}

export async function getAdminProducts(req, res) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, stock, is_active, seller_id, categories(name)')
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });

  const sellerIds = [...new Set((data || []).map((product) => product.seller_id).filter(Boolean))];
  let sellers = [];
  if (sellerIds.length) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', sellerIds);
    if (profilesError) return res.status(500).json({ message: profilesError.message });
    sellers = profiles || [];
  }
  const namesById = new Map(sellers.map((seller) => [seller.id, seller.full_name || seller.email]));
  res.json((data || []).map((product) => ({
    ...product,
    sellerName: namesById.get(product.seller_id) || ''
  })));
}

export async function getAdminOrders(req, res) {
  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('id, status, payment_status, total, shipping_address, phone, customer_id')
    .order('id', { ascending: false });
  if (ordersError) return res.status(500).json({ message: ordersError.message });

  const { data: items, error } = await supabase
    .from('order_items')
    .select('order_id, quantity, price, products(name)')
    .order('order_id', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });

  const customerIds = [...new Set((orders || [])
    .map((order) => order.customer_id)
    .filter(Boolean))];
  let customers = [];
  if (customerIds.length) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', customerIds);
    if (profilesError) return res.status(500).json({ message: profilesError.message });
    customers = profiles || [];
  }
  const namesById = new Map(customers.map((customer) => [customer.id, customer.full_name || customer.email]));
  const grouped = new Map();

  for (const order of orders || []) {
    grouped.set(order.id, {
      id: order.id,
      status: order.status,
      paymentStatus: order.payment_status,
      total: order.total,
      shippingAddress: order.shipping_address,
      phone: order.phone,
      customerName: namesById.get(order.customer_id) || '',
      items: []
    });
  }

  for (const item of items || []) {
    const group = grouped.get(item.order_id);
    if (!group) continue;
    group.items.push({
      productName: item.products ? item.products.name : '',
      quantity: item.quantity,
      price: item.price
    });
  }

  res.json([...grouped.values()]);
}
