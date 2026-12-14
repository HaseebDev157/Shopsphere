import { supabase } from '../config/supabase.js';

const FIELDS =
  'id, name, description, price, stock, image_url, is_active, category_id, seller_id, categories(name)';

const PUBLIC_FIELDS =
  `${FIELDS}, seller:profiles!products_seller_id_fkey(whatsapp_number)`;

function validate(body) {
  const name = (body.name || '').trim();
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (!name) return 'Name is required';
  if (Number.isNaN(price) || price < 0) return 'Price must be 0 or more';
  if (!Number.isInteger(stock) || stock < 0) return 'Stock must be a whole number, 0 or more';
  return null;
}

// Allowed sort options for the product list (whitelist: never trust raw input)
const SORTS = {
  newest:     { column: 'created_at', ascending: false },
  price_asc:  { column: 'price',      ascending: true  },
  price_desc: { column: 'price',      ascending: false },
  name_asc:   { column: 'name',       ascending: true  }
};

// query values can be strings, repeated keys (arrays) or objects: only accept a plain string
function asString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// returns a number >= 0, or null when the value is missing or invalid
function parsePrice(value) {
  const text = asString(value);
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
// Attach average rating and review count to products
async function addReviewStats(products) {
  if (!products.length) return products;

  const productIds = products.map(product => product.id);

  const { data: reviews, error } = await supabase
    .from('product_reviews')
    .select('product_id, rating')
    .in('product_id', productIds);

  if (error) throw error;

  const stats = {};

  for (const review of reviews || []) {
    if (!stats[review.product_id]) {
      stats[review.product_id] = {
        total: 0,
        count: 0
      };
    }

    stats[review.product_id].total += review.rating;
    stats[review.product_id].count++;
  }

  return products.map(product => {
    const result = stats[product.id];

    return {
      ...product,
      average_rating: result
        ? Number((result.total / result.count).toFixed(1))
        : 0,
      review_count: result ? result.count : 0
    };
  });
}

// PUBLIC: list active products
// optional: ?search= &category= &min_price= &max_price= &sort=newest|price_asc|price_desc|name_asc
export async function listProducts(req, res) {
  const search = asString(req.query.search).slice(0, 100);
  const category = asString(req.query.category);
  const sort = asString(req.query.sort);

  if (category && !/^\d{1,9}$/.test(category)) {
    return res.status(400).json({ message: 'Invalid category' });
  }

  let minPrice = parsePrice(req.query.min_price);
  let maxPrice = parsePrice(req.query.max_price);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];   // user typed them the wrong way round
  }

  // Object.hasOwn: names like "constructor" or "__proto__" must NOT count as a sort option
  const order = Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS.newest;
let q = supabase.from('products').select(PUBLIC_FIELDS)
    .eq('is_active', true)
    .order(order.column, { ascending: order.ascending });
  if (order.column !== 'created_at') q = q.order('created_at', { ascending: false });

  if (category) q = q.eq('category_id', Number(category));
  if (search) q = q.ilike('name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);   // % and _ match literally
  if (minPrice !== null) q = q.gte('price', minPrice);
  if (maxPrice !== null) q = q.lte('price', maxPrice);

  const { data, error } = await q;
  if (error) return res.status(500).json({ message: error.message });

try {
  const productsWithRatings = await addReviewStats(data || []);
  res.json(productsWithRatings);
} catch (err) {
  res.status(500).json({ message: err.message });
}
}
// PUBLIC: one product
export async function getProduct(req, res) {
  const { data, error } = await supabase.from('products').select(PUBLIC_FIELDS)
    .eq('id', req.params.id).eq('is_active', true).single();

  if (error || !data) {
    return res.status(404).json({ message: 'Product not found' });
  }
  try {
    const [productWithRating] = await addReviewStats([data]);
    res.json(productWithRating);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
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
  if (req.user.role === 'seller' && !req.user.is_approved) {
    res.status(403).json({ message: 'Your seller account is not approved' });
    return null;
  }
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