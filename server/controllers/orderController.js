import crypto from 'crypto';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { PaymentSession } from '../models/PaymentSession.js';
import { Product } from '../models/Product.js';
import { Promotion } from '../models/Promotion.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { resolveAndValidatePromoCode } from './promotionController.js';

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randPart}`;
}

async function restoreOrderStock(order) {
  const counts = new Map();
  const sizeRestores = new Map();
  const colorRestores = new Map();

  for (const item of order.items || []) {
    const id = item.product.toString();
    counts.set(id, (counts.get(id) || 0) + item.quantity);
    if (item.selectedSize) {
      if (!sizeRestores.has(id)) sizeRestores.set(id, new Map());
      const m = sizeRestores.get(id);
      const key = item.selectedSize.toLowerCase();
      m.set(key, (m.get(key) || 0) + item.quantity);
    }
    if (item.selectedColor) {
      if (!colorRestores.has(id)) colorRestores.set(id, new Map());
      const m = colorRestores.get(id);
      const key = item.selectedColor.toLowerCase();
      m.set(key, (m.get(key) || 0) + item.quantity);
    }
  }
  for (const bundle of order.bundles || []) {
    for (const bp of bundle.products || []) {
      const id = bp.product.toString();
      counts.set(id, (counts.get(id) || 0) + (bundle.quantity || 1));
    }
  }

  await Promise.all(
    [...counts.entries()].map(async ([productId, qty]) => {
      const prod = await Product.findById(productId);
      if (!prod) return;
      prod.stock = (prod.stock || 0) + qty;
      const sMap = sizeRestores.get(productId);
      if (sMap && Array.isArray(prod.sizes)) {
        for (const s of prod.sizes) {
          const add = sMap.get((s.label || '').toLowerCase());
          if (add) s.quantity = (s.quantity || 0) + add;
        }
      }
      const cMap = colorRestores.get(productId);
      if (cMap && Array.isArray(prod.colors)) {
        for (const c of prod.colors) {
          const add = cMap.get((c.name || '').toLowerCase());
          if (add) c.quantity = (c.quantity || 0) + add;
        }
      }
      await prod.save();
    })
  );
}

async function computeValidatedOrderPlan({
  rawItems = [],
  rawBundles = [],
  shippingAddress = {},
  paymentMethod,
  promoCode = '',
}) {
  if ((!Array.isArray(rawItems) || rawItems.length === 0) && (!Array.isArray(rawBundles) || rawBundles.length === 0)) {
    const err = new Error('Your cart is empty.');
    err.statusCode = 400;
    throw err;
  }

  const requiredAddr = ['fullName', 'phone', 'street', 'city', 'state', 'postalCode'];
  for (const field of requiredAddr) {
    if (!String(shippingAddress?.[field] || '').trim()) {
      const err = new Error(`Shipping ${field} is required.`);
      err.statusCode = 400;
      throw err;
    }
  }

  const settings =
    (await StoreSettings.findOne({ singletonKey: 'default' })) ||
    (await StoreSettings.create({ singletonKey: 'default' }));

  if (!['cod', 'upi'].includes(paymentMethod)) {
    const err = new Error('Payment method must be cod or upi.');
    err.statusCode = 400;
    throw err;
  }
  if (paymentMethod === 'cod' && !settings.enableCOD) {
    const err = new Error('Cash on Delivery is currently disabled.');
    err.statusCode = 400;
    throw err;
  }
  if (paymentMethod === 'upi' && !settings.enableUPI) {
    const err = new Error('UPI payment is currently disabled.');
    err.statusCode = 400;
    throw err;
  }
  if (Array.isArray(rawBundles) && rawBundles.length > 0 && !settings.bundleEnabled) {
    const err = new Error('Bundle builder promotions are currently disabled.');
    err.statusCode = 400;
    throw err;
  }

  const requiredStock = new Map();
  const requiredSizes = new Map();
  const requiredColors = new Map();
  const normalizedItems = [];

  for (const row of rawItems) {
    const productId = String(row?.product?._id || row?.product || row?.productId || '');
    const qty = Math.floor(Number(row?.quantity) || 0);
    const selectedSize = String(row?.selectedSize || '').trim();
    const selectedColor = String(row?.selectedColor || '').trim();
    if (!productId || qty < 1) {
      const err = new Error('Invalid item quantity in order.');
      err.statusCode = 400;
      throw err;
    }
    normalizedItems.push({ productId, selectedSize, selectedColor, quantity: qty });
    requiredStock.set(productId, (requiredStock.get(productId) || 0) + qty);
    if (selectedSize) {
      if (!requiredSizes.has(productId)) requiredSizes.set(productId, new Map());
      const m = requiredSizes.get(productId);
      const key = selectedSize.toLowerCase();
      const prev = m.get(key) || { label: selectedSize, qty: 0 };
      m.set(key, { label: prev.label, qty: prev.qty + qty });
    }
    if (selectedColor) {
      if (!requiredColors.has(productId)) requiredColors.set(productId, new Map());
      const m = requiredColors.get(productId);
      const key = selectedColor.toLowerCase();
      const prev = m.get(key) || { name: selectedColor, qty: 0 };
      m.set(key, { name: prev.name, qty: prev.qty + qty });
    }
  }

  const normalizedBundles = [];
  for (const b of rawBundles) {
    const productIds = (Array.isArray(b?.products) ? b.products : []).map((p) => String(p?._id || p));
    const qty = Math.floor(Number(b?.quantity) || 1);
    if (productIds.length !== settings.bundleSize || qty < 1) {
      const err = new Error(`Each bundle must contain exactly ${settings.bundleSize} products.`);
      err.statusCode = 400;
      throw err;
    }
    normalizedBundles.push({
      bundleId: String(b?.bundleId || `bundle-${Date.now()}`),
      productIds,
      quantity: qty,
    });
    for (const pid of productIds) {
      requiredStock.set(pid, (requiredStock.get(pid) || 0) + qty);
    }
  }

  const dbProducts = await Product.find({
    _id: { $in: [...requiredStock.keys()] },
    isActive: true,
  });
  const productById = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  const variantDecrements = [];
  for (const [pid, needed] of requiredStock.entries()) {
    const prod = productById.get(pid);
    if (!prod) {
      const err = new Error('One or more products in your cart are unavailable.');
      err.statusCode = 404;
      throw err;
    }
    if (prod.stock < needed) {
      const err = new Error(
        `Insufficient stock for "${prod.name}". Requested ${needed}, available ${prod.stock}.`
      );
      err.statusCode = 400;
      throw err;
    }
    const sizeMap = requiredSizes.get(pid);
    if (sizeMap && Array.isArray(prod.sizes) && prod.sizes.length > 0) {
      for (const [key, reqSize] of sizeMap.entries()) {
        const match = prod.sizes.find((s) => (s.label || '').toLowerCase() === key);
        if (!match || match.quantity < reqSize.qty) {
          const err = new Error(
            `Insufficient stock for "${prod.name}" (Size ${reqSize.label}). Requested ${reqSize.qty}, available ${match ? match.quantity : 0}.`
          );
          err.statusCode = 400;
          throw err;
        }
        variantDecrements.push({ id: pid, field: 'sizes', matchField: 'label', value: match.label, qty: reqSize.qty });
      }
    }
    const colorMap = requiredColors.get(pid);
    if (colorMap && Array.isArray(prod.colors) && prod.colors.length > 0) {
      for (const [key, reqColor] of colorMap.entries()) {
        const match = prod.colors.find((c) => (c.name || '').toLowerCase() === key);
        if (!match || match.quantity < reqColor.qty) {
          const err = new Error(
            `Insufficient stock for "${prod.name}" (Color ${reqColor.name}). Requested ${reqColor.qty}, available ${match ? match.quantity : 0}.`
          );
          err.statusCode = 400;
          throw err;
        }
        variantDecrements.push({ id: pid, field: 'colors', matchField: 'name', value: match.name, qty: reqColor.qty });
      }
    }
  }

  let itemsSubtotal = 0;
  const orderItems = normalizedItems.map((entry) => {
    const prod = productById.get(entry.productId);
    itemsSubtotal += prod.price * entry.quantity;
    return {
      product: prod._id,
      name: prod.name,
      price: prod.price,
      imageUrl: prod.imageUrl || '',
      model3dUrl: prod.model3dUrl || '',
      selectedSize: entry.selectedSize,
      selectedColor: entry.selectedColor,
      quantity: entry.quantity,
    };
  });

  let bundlesRawSubtotal = 0;
  let totalBundleDiscount = 0;
  const orderBundles = normalizedBundles.map((b) => {
    const snappedProducts = b.productIds.map((pid) => {
      const prod = productById.get(pid);
      return {
        product: prod._id,
        name: prod.name,
        price: prod.price,
        imageUrl: prod.imageUrl,
      };
    });
    const singleBundleSum = snappedProducts.reduce((acc, p) => acc + p.price, 0);
    const singleDiscount = Math.min(settings.bundleDiscountAmount || 0, singleBundleSum);
    const singleBundleTotal = Math.max(0, singleBundleSum - singleDiscount);

    bundlesRawSubtotal += singleBundleSum * b.quantity;
    totalBundleDiscount += singleDiscount * b.quantity;

    return {
      bundleId: b.bundleId,
      products: snappedProducts,
      discountAmount: singleDiscount,
      bundleTotal: singleBundleTotal,
      quantity: b.quantity,
    };
  });

  const subtotal = Number((itemsSubtotal + bundlesRawSubtotal).toFixed(2));
  const afterBundleSubtotal = Math.max(0, subtotal - totalBundleDiscount);
  const { promo: appliedPromo, discountAmount: promoDiscount } =
    await resolveAndValidatePromoCode(promoCode, afterBundleSubtotal);
  const discountedSubtotal = Math.max(0, afterBundleSubtotal - promoDiscount);
  const shippingFee =
    discountedSubtotal >= settings.freeShippingThreshold ? 0 : Number(settings.shippingFee || 0);
  const totalAmount = Number((discountedSubtotal + shippingFee).toFixed(2));

  return {
    settings,
    requiredStock,
    variantDecrements,
    productById,
    appliedPromo,
    promoDiscount,
    orderItems,
    orderBundles,
    subtotal,
    bundleDiscount: Number(totalBundleDiscount.toFixed(2)),
    shippingFee,
    totalAmount,
  };
}

async function executeOrderCreation({
  userId,
  userEmail,
  rawItems,
  rawBundles,
  shippingAddress,
  paymentMethod,
  upiTransactionRef = '',
  promoCode = '',
  forcePaid = false,
  confirmedByUserId = null,
}) {
  const decremented = [];
  try {
    const plan = await computeValidatedOrderPlan({
      rawItems,
      rawBundles,
      shippingAddress,
      paymentMethod,
      promoCode,
    });

    for (const [pid, needed] of plan.requiredStock.entries()) {
      const updated = await Product.findOneAndUpdate(
        { _id: pid, isActive: true, stock: { $gte: needed } },
        { $inc: { stock: -needed } },
        { new: true }
      );
      if (!updated) {
        for (const prev of decremented) {
          await Product.findByIdAndUpdate(prev.id, { $inc: { stock: prev.qty } });
        }
        const prod = plan.productById.get(pid);
        const err = new Error(
          `Stock changed for "${prod?.name || 'product'}". Please review your cart.`
        );
        err.statusCode = 400;
        throw err;
      }
      decremented.push({ id: pid, qty: needed });
    }

    const decrementedVariants = [];
    for (const v of plan.variantDecrements) {
      const updatedVariant = await Product.findOneAndUpdate(
        {
          _id: v.id,
          isActive: true,
          [v.field]: { $elemMatch: { [v.matchField]: v.value, quantity: { $gte: v.qty } } },
        },
        { $inc: { [`${v.field}.$.quantity`]: -v.qty } },
        { new: true }
      );
      if (!updatedVariant) {
        for (const prev of decremented) {
          await Product.findByIdAndUpdate(prev.id, { $inc: { stock: prev.qty } });
        }
        for (const prevV of decrementedVariants) {
          await Product.findOneAndUpdate(
            { _id: prevV.id, [`${prevV.field}.${prevV.matchField}`]: prevV.value },
            { $inc: { [`${prevV.field}.$.quantity`]: prevV.qty } }
          );
        }
        const prod = plan.productById.get(v.id);
        const err = new Error(
          `Variant stock changed for "${prod?.name || 'product'}". Please review your cart.`
        );
        err.statusCode = 400;
        throw err;
      }
      decrementedVariants.push(v);
    }

    const trimmedUtr = String(upiTransactionRef || '').trim();
    const paymentStatus = forcePaid
      ? 'paid'
      : paymentMethod === 'upi'
        ? trimmedUtr
          ? 'verification_pending'
          : 'pending'
        : 'pending';

    const orderStatus = forcePaid ? 'Confirmed' : 'Pending';
    const history = [
      {
        status: 'Pending',
        note: forcePaid
          ? `Order placed via UPI${trimmedUtr ? ` (Ref: ${trimmedUtr})` : ''}.`
          : paymentMethod === 'upi'
            ? trimmedUtr
              ? `Order placed via UPI (Ref: ${trimmedUtr}). Awaiting payment verification.`
              : 'Order placed via UPI. Awaiting payment verification.'
            : 'Order placed with Cash on Delivery.',
        updatedBy: userId,
        timestamp: new Date(),
      },
    ];

    if (forcePaid) {
      history.push({
        status: 'Confirmed',
        note: 'UPI payment confirmed automatically. Order confirmed.',
        updatedBy: confirmedByUserId || userId,
        timestamp: new Date(),
      });
    }

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: userId,
      items: plan.orderItems,
      bundles: plan.orderBundles,
      shippingAddress: {
        fullName: shippingAddress.fullName.trim(),
        phone: shippingAddress.phone.trim(),
        email: (shippingAddress.email || userEmail || '').trim().toLowerCase(),
        street: shippingAddress.street.trim(),
        city: shippingAddress.city.trim(),
        state: shippingAddress.state.trim(),
        postalCode: shippingAddress.postalCode.trim(),
        country: (shippingAddress.country || 'India').trim(),
      },
      currencyCode: plan.settings.currencyCode,
      currencySymbol: plan.settings.currencySymbol,
      subtotal: plan.subtotal,
      bundleDiscount: plan.bundleDiscount,
      promoCode: plan.appliedPromo?.code || '',
      promoDiscount: plan.promoDiscount || 0,
      shippingFee: plan.shippingFee,
      totalAmount: plan.totalAmount,
      paymentMethod,
      paymentStatus,
      upiTransactionRef: trimmedUtr,
      status: orderStatus,
      trackingHistory: history,
    });

    if (plan.appliedPromo) {
      await Promotion.findByIdAndUpdate(plan.appliedPromo._id, { $inc: { usedCount: 1 } });
    }

    await Cart.findOneAndUpdate({ user: userId }, { items: [], bundles: [] });
    return order;
  } catch (err) {
    for (const prev of decremented) {
      await Product.findByIdAndUpdate(prev.id, { $inc: { stock: prev.qty } });
    }
    throw err;
  }
}

export async function createOrder(req, res, next) {
  try {
    const {
      items: rawItems = [],
      bundles: rawBundles = [],
      shippingAddress = {},
      paymentMethod,
      upiTransactionRef = '',
      promoCode = '',
    } = req.body;

    const order = await executeOrderCreation({
      userId: req.user._id,
      userEmail: req.user.email,
      rawItems,
      rawBundles,
      shippingAddress,
      paymentMethod,
      upiTransactionRef,
      promoCode,
    });

    return res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function createPaymentSession(req, res, next) {
  try {
    const {
      items: rawItems = [],
      bundles: rawBundles = [],
      shippingAddress = {},
      promoCode = '',
    } = req.body;
    const plan = await computeValidatedOrderPlan({
      rawItems,
      rawBundles,
      shippingAddress,
      paymentMethod: 'upi',
      promoCode,
    });

    const settings = plan.settings;
    const sessionId = `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const pn = encodeURIComponent((settings.upiMerchantName || settings.storeName || 'Store').trim());
    const cu = encodeURIComponent((settings.currencyCode || 'INR').trim());
    const amt = plan.totalAmount.toFixed(2);

    let upiUri = String(settings.upiPayUrl || '').trim();
    if (!upiUri && settings.upiId) {
      upiUri = `upi://pay?pa=${encodeURIComponent(settings.upiId.trim())}&pn=${pn}&cu=${cu}`;
    }
    if (!upiUri) {
      return res.status(400).json({
        message: 'Store UPI ID or Payment URL is not configured by Admin yet.',
      });
    }
    if (!/[?&]am=/i.test(upiUri)) {
      upiUri += `${upiUri.includes('?') ? '&' : '?'}am=${amt}`;
    }
    if (!/[?&]tn=/i.test(upiUri)) {
      upiUri += `&tn=${encodeURIComponent(sessionId)}`;
    }

    const session = await PaymentSession.create({
      sessionId,
      user: req.user._id,
      orderPayload: { items: rawItems, bundles: rawBundles, shippingAddress, promoCode },
      amount: plan.totalAmount,
      currencyCode: settings.currencyCode,
      currencySymbol: settings.currencySymbol,
      upiId: settings.upiId || '',
      upiUri,
      status: 'awaiting_payment',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    return res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
}

export async function getPaymentSessionStatus(req, res, next) {
  try {
    const session = await PaymentSession.findOne({ sessionId: req.params.sessionId });
    if (!session) {
      return res.status(404).json({ message: 'Payment session not found.' });
    }
    const isOwner = session.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: cannot access this payment session.' });
    }

    if (session.status === 'awaiting_payment' && session.expiresAt < new Date()) {
      session.status = 'expired';
      await session.save();
    }

    return res.json({ session });
  } catch (err) {
    next(err);
  }
}

export async function listActivePaymentSessionsAdmin(_req, res, next) {
  try {
    const sessions = await PaymentSession.find({
      status: 'awaiting_payment',
      expiresAt: { $gt: new Date() },
    })
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    return res.json({ sessions });
  } catch (err) {
    next(err);
  }
}

export async function confirmPaymentSessionAdmin(req, res, next) {
  try {
    const session = await PaymentSession.findOne({ sessionId: req.params.sessionId }).populate(
      'user',
      'email'
    );
    if (!session) {
      return res.status(404).json({ message: 'Payment session not found.' });
    }

    if (session.status === 'paid' && session.completedOrderId) {
      const existingOrder = await Order.findById(session.completedOrderId);
      return res.json({ session, order: existingOrder });
    }

    const utrRef = String(req.body?.utrRef || session.utrRef || session.sessionId).trim();
    const order = await executeOrderCreation({
      userId: session.user._id,
      userEmail: session.user.email,
      rawItems: session.orderPayload?.items || [],
      rawBundles: session.orderPayload?.bundles || [],
      shippingAddress: session.orderPayload?.shippingAddress || {},
      paymentMethod: 'upi',
      upiTransactionRef: utrRef,
      promoCode: session.orderPayload?.promoCode || '',
      forcePaid: true,
      confirmedByUserId: req.user._id,
    });

    session.status = 'paid';
    session.utrRef = utrRef;
    session.completedOrderId = order._id;
    await session.save();

    return res.json({ session, order });
  } catch (err) {
    next(err);
  }
}

export async function getMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const isOwner = order.user?._id?.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: you cannot access this order.' });
    }

    return res.json({ order });
  } catch (err) {
    next(err);
  }
}

export async function trackOrderPublic(req, res, next) {
  try {
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const contact = String(req.query.contact || '').trim().toLowerCase();

    if (!orderNumber || !contact) {
      return res.status(400).json({ message: 'Order number and phone or email are required.' });
    }

    const order = await Order.findOne({ orderNumber }).populate('user', 'email');
    if (!order) {
      return res.status(404).json({ message: 'No matching order found.' });
    }

    const phoneMatch = order.shippingAddress?.phone?.trim().toLowerCase() === contact;
    const emailMatch =
      order.shippingAddress?.email?.trim().toLowerCase() === contact ||
      order.user?.email?.trim().toLowerCase() === contact;

    if (!phoneMatch && !emailMatch) {
      return res.status(404).json({ message: 'No matching order found for those details.' });
    }

    return res.json({
      tracking: {
        orderNumber: order.orderNumber,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        currencySymbol: order.currencySymbol,
        totalAmount: order.totalAmount,
        itemCount:
          order.items.reduce((acc, i) => acc + i.quantity, 0) +
          order.bundles.reduce((acc, b) => acc + (b.quantity || 1) * b.products.length, 0),
        createdAt: order.createdAt,
        trackingHistory: order.trackingHistory,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelMyOrder(req, res, next) {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you cannot cancel this order.' });
    }

    if (order.status !== 'Pending') {
      return res.status(400).json({
        message: `Orders in "${order.status}" status can no longer be cancelled by the customer.`,
      });
    }

    order.status = 'Cancelled';
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
    }
    order.trackingHistory.push({
      status: 'Cancelled',
      note: req.body?.reason?.trim() || 'Cancelled by customer before confirmation.',
      updatedBy: req.user._id,
      timestamp: new Date(),
    });

    await order.save();
    await restoreOrderStock(order);

    return res.json({ order });
  } catch (err) {
    next(err);
  }
}

export async function getAllOrdersAdmin(req, res, next) {
  try {
    const { status = '', paymentStatus = '', q = '' } = req.query;
    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (paymentStatus && paymentStatus !== 'All') filter.paymentStatus = paymentStatus;
    if (q.trim()) {
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { orderNumber: new RegExp(escaped, 'i') },
        { upiTransactionRef: new RegExp(escaped, 'i') },
        { 'shippingAddress.fullName': new RegExp(escaped, 'i') },
      ];
    }

    const [orders, allOrders, lowStockProducts] = await Promise.all([
      Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }),
      Order.find({}, 'status paymentMethod paymentStatus totalAmount'),
      Product.countDocuments({
        $expr: { $lte: ['$stock', '$lowStockThreshold'] },
      }),
    ]);

    const stats = {
      totalOrders: allOrders.length,
      pendingOrders: allOrders.filter((o) => o.status === 'Pending').length,
      pendingUpiVerifications: allOrders.filter(
        (o) =>
          o.paymentMethod === 'upi' &&
          o.status !== 'Cancelled' &&
          ['pending', 'verification_pending'].includes(o.paymentStatus)
      ).length,
      totalRevenue: Number(
        allOrders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((acc, o) => acc + (o.totalAmount || 0), 0)
          .toFixed(2)
      ),
      lowStockProducts,
    };

    return res.json({ orders, stats });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatusAdmin(req, res, next) {
  try {
    const { status, paymentStatus, note = '' } = req.body;
    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const previousStatus = order.status;
    let changed = false;

    if (status && status !== order.status) {
      const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid order status.' });
      }
      if (previousStatus === 'Cancelled' && status !== 'Cancelled') {
        return res.status(400).json({ message: 'Cancelled orders cannot be reopened.' });
      }
      order.status = status;
      changed = true;
    }

    if (paymentStatus && paymentStatus !== order.paymentStatus) {
      const validPayStatuses = ['pending', 'verification_pending', 'paid', 'failed', 'refunded'];
      if (!validPayStatuses.includes(paymentStatus)) {
        return res.status(400).json({ message: 'Invalid payment status.' });
      }
      order.paymentStatus = paymentStatus;
      changed = true;
    }

    if (changed || note.trim()) {
      order.trackingHistory.push({
        status: order.status,
        note:
          note.trim() ||
          `Updated by Admin (Status: ${order.status}, Payment: ${order.paymentStatus}).`,
        updatedBy: req.user._id,
        timestamp: new Date(),
      });
    }

    await order.save();

    if (previousStatus !== 'Cancelled' && order.status === 'Cancelled') {
      await restoreOrderStock(order);
    }

    return res.json({ order });
  } catch (err) {
    next(err);
  }
}
