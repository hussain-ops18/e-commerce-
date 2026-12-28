import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';

export async function listUsersAdmin(_req, res, next) {
  try {
    const [users, orders] = await Promise.all([
      User.find({}).sort({ createdAt: -1 }),
      Order.find({}, 'user totalAmount status shippingAddress createdAt orderNumber').sort({
        createdAt: -1,
      }),
    ]);

    const statsByUser = new Map();
    for (const ord of orders) {
      const uid = ord.user?.toString();
      if (!uid) continue;
      const prev = statsByUser.get(uid) || {
        orderCount: 0,
        activeOrderCount: 0,
        totalSpent: 0,
        lastOrderDate: null,
        lastOrderNumber: '',
        lastShippingAddress: null,
      };
      prev.orderCount += 1;
      if (ord.status !== 'Cancelled') {
        prev.activeOrderCount += 1;
        prev.totalSpent = Number((prev.totalSpent + Number(ord.totalAmount || 0)).toFixed(2));
      }
      if (!prev.lastOrderDate) {
        prev.lastOrderDate = ord.createdAt;
        prev.lastOrderNumber = ord.orderNumber || '';
        prev.lastShippingAddress = ord.shippingAddress || null;
      }
      statsByUser.set(uid, prev);
    }

    const enrichedUsers = users.map((u) => {
      const plain = u.toJSON();
      const s = statsByUser.get(u._id.toString()) || {
        orderCount: 0,
        activeOrderCount: 0,
        totalSpent: 0,
        lastOrderDate: null,
        lastOrderNumber: '',
        lastShippingAddress: null,
      };
      let segment = 'New';
      if (!plain.isActive) segment = 'Disabled';
      else if (s.totalSpent >= 5000 || s.activeOrderCount >= 3) segment = 'VIP';
      else if (s.activeOrderCount >= 2) segment = 'Repeat';
      else if (s.orderCount >= 1) segment = 'Customer';

      return {
        ...plain,
        phone: plain.phone || s.lastShippingAddress?.phone || '',
        orderCount: s.orderCount,
        totalSpent: s.totalSpent,
        lastOrderDate: s.lastOrderDate,
        lastOrderNumber: s.lastOrderNumber,
        lastShippingAddress: s.lastShippingAddress,
        segment,
      };
    });

    return res.json({ users: enrichedUsers });
  } catch (err) {
    next(err);
  }
}

export async function getCustomerOrdersAdmin(req, res, next) {
  try {
    const customer = await User.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }
    const orders = await Order.find({ user: customer._id }).sort({ createdAt: -1 });
    return res.json({ customer: customer.toJSON(), orders });
  } catch (err) {
    next(err);
  }
}

export async function updateUserAdmin(req, res, next) {
  try {
    const { role, isActive, phone, notes } = req.body;
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (target._id.toString() === req.user._id.toString()) {
      if ((role && role !== 'admin') || isActive === false) {
        return res.status(400).json({
          message: 'You cannot demote or disable your own administrator account.',
        });
      }
    }

    if (role !== undefined) {
      if (!['user', 'admin'].includes(role)) {
        return res.status(400).json({ message: 'Role must be user or admin.' });
      }
      if (target.role !== role) {
        target.tokenVersion = (target.tokenVersion || 0) + 1;
      }
      target.role = role;
    }

    if (isActive !== undefined) {
      const nextActive = Boolean(isActive);
      if (!nextActive && target.isActive) {
        target.tokenVersion = (target.tokenVersion || 0) + 1;
      }
      target.isActive = nextActive;
    }

    if (phone !== undefined) {
      target.phone = String(phone || '').trim();
    }

    if (notes !== undefined) {
      target.notes = String(notes || '').trim();
    }

    await target.save();
    return res.json({ user: target.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function subscribeNewsletter(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existing = await NewsletterSubscriber.findOne({ email });
    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        await existing.save();
      }
      return res.json({ message: 'You are subscribed for early drop alerts.', subscriber: existing });
    }

    const subscriber = await NewsletterSubscriber.create({ email });
    return res.status(201).json({
      message: 'Welcome to First Dibs! You are subscribed.',
      subscriber,
    });
  } catch (err) {
    next(err);
  }
}

export async function listNewsletterAdmin(_req, res, next) {
  try {
    const subscribers = await NewsletterSubscriber.find({}).sort({ createdAt: -1 });
    return res.json({ subscribers });
  } catch (err) {
    next(err);
  }
}
