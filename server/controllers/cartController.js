import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { User } from '../models/User.js';

async function formatPopulatedCart(userId) {
  let cart = await Cart.findOne({ user: userId })
    .populate('items.product')
    .populate('bundles.products');

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [], bundles: [] });
  }

  // Filter out deleted or inactive products cleanly
  const validItems = cart.items.filter((entry) => entry.product && entry.product.isActive);
  const validBundles = cart.bundles.filter(
    (b) => Array.isArray(b.products) && b.products.length > 0 && b.products.every((p) => p && p.isActive)
  );

  if (validItems.length !== cart.items.length || validBundles.length !== cart.bundles.length) {
    cart.items = validItems.map((i) => ({
      product: i.product._id,
      selectedSize: i.selectedSize || '',
      selectedColor: i.selectedColor || '',
      quantity: i.quantity,
    }));
    cart.bundles = validBundles.map((b) => ({
      bundleId: b.bundleId,
      products: b.products.map((p) => p._id),
      quantity: b.quantity,
    }));
    await cart.save();
    cart = await Cart.findOne({ user: userId })
      .populate('items.product')
      .populate('bundles.products');
  }

  return cart;
}

function getServerVariantCap(prod, selectedSize = '', selectedColor = '') {
  let cap = Number(prod?.stock ?? 0);
  if (selectedSize && Array.isArray(prod?.sizes) && prod.sizes.length > 0) {
    const match = prod.sizes.find((s) => (s.label || '').toLowerCase() === selectedSize.toLowerCase());
    cap = Math.min(cap, Number(match ? match.quantity : 0));
  }
  if (selectedColor && Array.isArray(prod?.colors) && prod.colors.length > 0) {
    const match = prod.colors.find((c) => (c.name || '').toLowerCase() === selectedColor.toLowerCase());
    cap = Math.min(cap, Number(match ? match.quantity : 0));
  }
  return Math.max(0, cap);
}

async function sanitizeIncomingCart(rawItems = [], rawBundles = []) {
  const settings = await StoreSettings.findOne({ singletonKey: 'default' });
  const bundleSize = settings?.bundleSize || 3;

  const itemMap = new Map();
  for (const row of Array.isArray(rawItems) ? rawItems : []) {
    const productId = row?.product?._id || row?.product || row?.productId;
    const qty = Math.max(1, Math.floor(Number(row?.quantity) || 1));
    const selectedSize = String(row?.selectedSize || '').trim();
    const selectedColor = String(row?.selectedColor || '').trim();
    if (!productId) continue;
    const key = `${productId.toString()}::${selectedSize.toLowerCase()}::${selectedColor.toLowerCase()}`;
    const existing = itemMap.get(key);
    itemMap.set(key, {
      productId: productId.toString(),
      selectedSize: existing?.selectedSize || selectedSize,
      selectedColor: existing?.selectedColor || selectedColor,
      qty: (existing?.qty || 0) + qty,
    });
  }

  const productIds = new Set([...itemMap.values()].map((v) => v.productId));
  const cleanBundles = [];
  for (const b of Array.isArray(rawBundles) ? rawBundles : []) {
    const ids = (Array.isArray(b?.products) ? b.products : []).map((p) => (p?._id || p).toString());
    if (ids.length !== bundleSize) continue;
    ids.forEach((id) => productIds.add(id));
    cleanBundles.push({
      bundleId: String(b?.bundleId || `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      products: ids,
      quantity: Math.max(1, Math.floor(Number(b?.quantity) || 1)),
    });
  }

  const dbProducts = await Product.find({
    _id: { $in: [...productIds] },
    isActive: true,
  });
  const productById = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  const sanitizedItems = [];
  for (const entry of itemMap.values()) {
    const prod = productById.get(entry.productId);
    const cap = getServerVariantCap(prod, entry.selectedSize, entry.selectedColor);
    if (!prod || cap <= 0) continue;
    sanitizedItems.push({
      product: prod._id,
      selectedSize: entry.selectedSize,
      selectedColor: entry.selectedColor,
      quantity: Math.min(entry.qty, cap),
    });
  }

  const sanitizedBundles = cleanBundles.filter((b) =>
    b.products.every((id) => {
      const prod = productById.get(id);
      return prod && prod.stock > 0;
    })
  );

  return { items: sanitizedItems, bundles: sanitizedBundles };
}

export async function getCart(req, res, next) {
  try {
    const cart = await formatPopulatedCart(req.user._id);
    return res.json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function updateCart(req, res, next) {
  try {
    const { items = [], bundles = [] } = req.body;
    const sanitized = await sanitizeIncomingCart(items, bundles);

    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { user: req.user._id, items: sanitized.items, bundles: sanitized.bundles },
      { upsert: true, new: true }
    );

    const cart = await formatPopulatedCart(req.user._id);
    return res.json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function mergeCart(req, res, next) {
  try {
    const { items: guestItems = [], bundles: guestBundles = [] } = req.body;
    const existing = await Cart.findOne({ user: req.user._id });

    const combinedItems = [
      ...(existing?.items || []).map((i) => ({
        product: i.product.toString(),
        selectedSize: i.selectedSize || '',
        selectedColor: i.selectedColor || '',
        quantity: i.quantity,
      })),
      ...guestItems,
    ];
    const combinedBundles = [
      ...(existing?.bundles || []).map((b) => ({
        bundleId: b.bundleId,
        products: b.products.map((p) => p.toString()),
        quantity: b.quantity,
      })),
      ...guestBundles,
    ];

    const sanitized = await sanitizeIncomingCart(combinedItems, combinedBundles);

    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { user: req.user._id, items: sanitized.items, bundles: sanitized.bundles },
      { upsert: true, new: true }
    );

    const cart = await formatPopulatedCart(req.user._id);
    return res.json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function clearCart(req, res, next) {
  try {
    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { items: [], bundles: [] },
      { upsert: true }
    );
    const cart = await formatPopulatedCart(req.user._id);
    return res.json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function getWishlist(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('wishlist');
    const wishlist = (user?.wishlist || []).filter((p) => p && p.isActive);
    return res.json({ wishlist });
  } catch (err) {
    next(err);
  }
}

export async function toggleWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const user = await User.findById(req.user._id);
    const idx = user.wishlist.findIndex((id) => id.toString() === productId);
    let added = false;
    if (idx >= 0) {
      user.wishlist.splice(idx, 1);
    } else {
      user.wishlist.push(product._id);
      added = true;
    }
    await user.save();

    const populated = await User.findById(req.user._id).populate('wishlist');
    const wishlist = (populated?.wishlist || []).filter((p) => p && p.isActive);
    return res.json({ added, wishlist });
  } catch (err) {
    next(err);
  }
}
