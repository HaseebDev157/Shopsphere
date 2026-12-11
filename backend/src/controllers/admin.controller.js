import { supabase } from '../config/supabase.js';

const PROFILE_FIELDS = 'id, full_name, email, role, is_approved';

// Count rows of a table (optionally with a filter)
function countRows(table, applyFilter) {
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (applyFilter) query = applyFilter(query);
  return query;
}

// GET /api/admin/stats
export async function getAdminStats(req, res) {
  const results = await Promise.all([
    countRows('profiles'),
    countRows('profiles', (q) => q.eq('role', 'seller').eq('is_approved', false)),
    countRows('products'),
    countRows('orders')
  ]);

  const failed = results.find((r) => r.error);
  if (failed) return res.status(500).json({ message: failed.error.message });

  const [users, pendingSellers, products, orders] = results;
  res.json({
    userCount: users.count || 0,
    sellerPendingCount: pendingSellers.count || 0,
    productCount: products.count || 0,
    orderCount: orders.count || 0
  });
}

// GET /api/admin/users
export async function getAdminUsers(req, res) {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_FIELDS)
    .order('full_name', { ascending: true })
    .limit(500);

  if (error) return res.status(500).json({ message: error.message });
  res.json(data || []);
}

// PUT /api/admin/users/:id/role   body: { role }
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
    .select(PROFILE_FIELDS)
    .eq('id', req.params.id)
    .maybeSingle();
  if (targetError) return res.status(500).json({ message: targetError.message });
  if (!target) return res.status(404).json({ message: 'User not found' });

  // Nothing to change
  if (target.role === role) return res.json(target);

  // A new seller must be approved by an admin. Everyone else counts as approved.
  const { data, error } = await supabase
    .from('profiles')
    .update({ role, is_approved: role !== 'seller' })
    .eq('id', req.params.id)
    .select(PROFILE_FIELDS)
    .single();
  if (error) return res.status(500).json({ message: error.message });

  res.json(data);
}

// PUT /api/admin/sellers/:id/approve   body: { approved: true | false }
export async function updateSellerApproval(req, res) {
  let approved = req.body?.approved;
  if (typeof approved !== 'boolean') {
    const status = String(req.body?.status || '').toLowerCase();
    if (status === 'approved') approved = true;
    else if (status === 'rejected') approved = false;
  }
  if (typeof approved !== 'boolean') {
    return res.status(400).json({ message: 'Send { "approved": true } or { "approved": false }' });
  }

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
    .select(PROFILE_FIELDS)
    .single();
  if (error) return res.status(500).json({ message: error.message });

  res.json(data);
}

// GET /api/admin/products
export async function getAdminProducts(req, res) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, stock, is_active, seller_id, categories(name), profiles(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return res.status(500).json({ message: error.message });

  res.json((data || []).map(({ profiles, ...product }) => ({
    ...product,
    sellerName: profiles ? profiles.full_name || profiles.email : ''
  })));
}

// PUT /api/admin/products/:id/active   body: { is_active: true | false }
export async function setProductActive(req, res) {
  if (typeof req.body?.is_active !== 'boolean') {
    return res.status(400).json({ message: 'Send { "is_active": true } or { "is_active": false }' });
  }

  const { data, error } = await supabase
    .from('products')
    .update({ is_active: req.body.is_active })
    .eq('id', req.params.id)
    .select('id, is_active')
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!data) return res.status(404).json({ message: 'Product not found' });
  res.json(data);
}

// GET /api/admin/orders
export async function getAdminOrders(req, res) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, status, payment_status, payment_method, total, shipping_address, phone, created_at, ' +
      'profiles(full_name, email), order_items(quantity, price, status, products(name))'
    )
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return res.status(500).json({ message: error.message });

  res.json((data || []).map((order) => ({
    id: order.id,
    status: order.status,
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method,
    total: order.total,
    shippingAddress: order.shipping_address,
    phone: order.phone,
    createdAt: order.created_at,
    customerName: order.profiles ? order.profiles.full_name || order.profiles.email : '',
    items: (order.order_items || []).map((item) => ({
      productName: item.products ? item.products.name : '',
      quantity: item.quantity,
      price: item.price,
      status: item.status
    }))
  })));
}