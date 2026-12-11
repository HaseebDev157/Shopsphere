import { supabase } from '../config/supabase.js';

const ROLES = ['customer', 'seller', 'admin'];

// GET /api/admin/stats
export async function getAdminStats(req, res) {
  const [users, pending, orders] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .eq('role', 'seller').eq('is_approved', false),
    supabase.from('orders').select('id', { count: 'exact', head: true })
  ]);

  const failed = [users, pending, orders].find((r) => r.error);
  if (failed) return res.status(500).json({ message: failed.error.message });

  res.json({
    userCount: users.count || 0,
    sellerPendingCount: pending.count || 0,
    orderCount: orders.count || 0
  });
}

// GET /api/admin/users
export async function getAdminUsers(req, res) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, is_approved')
    .order('full_name');
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
}

// PUT /api/admin/users/:id/role   body: { role }
export async function updateUserRole(req, res) {
  const role = String(req.body?.role || '');
  if (!ROLES.includes(role)) {
    return res.status(400).json({ message: 'Role must be customer, seller or admin' });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot change your own role' });
  }

  // A new seller must be approved by the admin first
  const changes = { role, is_approved: role !== 'seller' };
  const { data, error } = await supabase
    .from('profiles')
    .update(changes)
    .eq('id', req.params.id)
    .select('id, full_name, email, role, is_approved')
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!data) return res.status(404).json({ message: 'User not found' });
  res.json(data);
}

// PUT /api/admin/sellers/:id/approve   body: { approved: true | false }
export async function updateSellerApproval(req, res) {
  if (typeof req.body?.approved !== 'boolean') {
    return res.status(400).json({ message: 'approved must be true or false' });
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ is_approved: req.body.approved })
    .eq('id', req.params.id)
    .eq('role', 'seller')
    .select('id, full_name, email, role, is_approved')
    .maybeSingle();

  if (error) return res.status(500).json({ message: error.message });
  if (!data) return res.status(404).json({ message: 'Seller not found' });
  res.json(data);
}

// GET /api/admin/products
export async function getAdminProducts(req, res) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, stock, is_active, seller_id, categories(name)')
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });

  const sellerIds = [...new Set(data.map((p) => p.seller_id).filter(Boolean))];
  const names = await loadNames(sellerIds);
  if (names.error) return res.status(500).json({ message: names.error.message });

  res.json(data.map((p) => ({ ...p, sellerName: names.map.get(p.seller_id) || '' })));
}

// GET /api/admin/orders
export async function getAdminOrders(req, res) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, customer_id, total, status, payment_status, shipping_address, phone, created_at, ' +
      'order_items(quantity, products(name))'
    )
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return res.status(500).json({ message: error.message });

  const customerIds = [...new Set(data.map((o) => o.customer_id).filter(Boolean))];
  const names = await loadNames(customerIds);
  if (names.error) return res.status(500).json({ message: names.error.message });

  res.json(data.map((o) => ({
    id: o.id,
    customerName: names.map.get(o.customer_id) || '',
    total: o.total,
    status: o.status,
    paymentStatus: o.payment_status,
    shippingAddress: o.shipping_address,
    phone: o.phone,
    createdAt: o.created_at,
    items: (o.order_items || []).map((i) => ({
      productName: i.products ? i.products.name : '',
      quantity: i.quantity
    }))
  })));
}

// helper: ids -> Map(id -> full_name)
async function loadNames(ids) {
  if (!ids.length) return { map: new Map() };
  const { data, error } = await supabase.from('profiles').select('id, full_name').in('id', ids);
  if (error) return { error };
  return { map: new Map(data.map((p) => [p.id, p.full_name])) };
}