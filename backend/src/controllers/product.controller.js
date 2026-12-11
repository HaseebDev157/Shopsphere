import { supabase } from '../config/supabase.js';

const FIELDS =
  'id, name, description, price, stock, image_url, is_active, category_id, seller_id, categories(name)';

function validate(body) {
  const name = (body.name || '').trim();
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (!name) return 'Name is required';
  if (Number.isNaN(price) || price < 0) return 'Price must be 0 or more';
  if (!Number.isInteger(stock) || stock < 0) return 'Stock must be a whole number, 0 or more';
  return null;
}

// PUBLIC: list active products (optional ?search= and ?category=)
export async function listProducts(req, res) {
  const { search, category } = req.query;
  let q = supabase.from('products').select(FIELDS)
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  if (category) q = q.eq('category_id', category);
  if (search) q = q.ilike('name', `%${search}%`);

  const { data, error } = await q;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
}

// PUBLIC: one product
export async function getProduct(req, res) {
  const { data, error } = await supabase.from('products').select(FIELDS)
    .eq('id', req.params.id).eq('is_active', true).single();
  if (error || !data) return res.status(404).json({ message: 'Product not found' });
  res.json(data);
}

// SELLER/ADMIN: my own products (including inactive)
export async function myProducts(req, res) {
  const { data, error } = await supabase.from('products').select(FIELDS)
    .eq('seller_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
}

// SELLER/ADMIN: create
export async function createProduct(req, res) {
  if (req.user.role === 'seller' && !req.user.is_approved) {
    return res.status(403).json({ message: 'Your seller account is not approved yet' });
  }
  const problem = validate(req.body);
  if (problem) return res.status(400).json({ message: problem });

  const { name, description, price, stock, image_url, category_id } = req.body;
  const { data, error } = await supabase.from('products').insert({
    seller_id: req.user.id,
    name: name.trim(),
    description: description || null,
    price: Number(price),
    stock: Number(stock),
    image_url: image_url || null,
    category_id: category_id ? Number(category_id) : null
  }).select().single();

  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
}

// helper: load a product and make sure the user may change it
async function loadOwned(req, res) {
  const { data: product, error } = await supabase.from('products')
    .select('id, seller_id').eq('id', req.params.id).single();
  if (error || !product) {
    res.status(404).json({ message: 'Product not found' });
    return null;
  }
  if (product.seller_id !== req.user.id && req.user.role !== 'admin') {
    res.status(403).json({ message: 'You can only change your own products' });
    return null;
  }
  return product;
}

// SELLER/ADMIN: update
export async function updateProduct(req, res) {
  const product = await loadOwned(req, res);
  if (!product) return;

  const problem = validate(req.body);
  if (problem) return res.status(400).json({ message: problem });

  const { name, description, price, stock, image_url, category_id, is_active } = req.body;
  const { data, error } = await supabase.from('products').update({
    name: name.trim(),
    description: description || null,
    price: Number(price),
    stock: Number(stock),
    image_url: image_url || null,
    category_id: category_id ? Number(category_id) : null,
    ...(typeof is_active === 'boolean' ? { is_active } : {})
  }).eq('id', product.id).select().single();

  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
}

// SELLER/ADMIN: delete
export async function deleteProduct(req, res) {
  const product = await loadOwned(req, res);
  if (!product) return;

  const { error } = await supabase.from('products').delete().eq('id', product.id);

  // 23503 = product already appears in past orders, so hide it instead of deleting
  if (error && error.code === '23503') {
    await supabase.from('products').update({ is_active: false }).eq('id', product.id);
    return res.json({ message: 'Product has past orders, so it was hidden instead of deleted' });
  }
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: 'Product deleted' });
}