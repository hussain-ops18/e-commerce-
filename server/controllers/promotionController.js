import { Promotion } from '../models/Promotion.js';

export function isPromotionCurrentlyLive(promo, now = new Date()) {
  if (!promo || !promo.isActive) return false;
  if (promo.startsAt && new Date(promo.startsAt) > now) return false;
  if (promo.endsAt && new Date(promo.endsAt) < now) return false;
  if (promo.usageLimit > 0 && (promo.usedCount || 0) >= promo.usageLimit) return false;
  return true;
}

export function computePromoDiscount(promo, subtotalAfterBundle = 0) {
  if (!promo || promo.discountType === 'none' || Number(promo.discountValue || 0) <= 0) {
    return 0;
  }
  const base = Math.max(0, Number(subtotalAfterBundle) || 0);
  if (base < Number(promo.minOrderAmount || 0)) {
    return 0;
  }
  let raw = 0;
  if (promo.discountType === 'percent') {
    raw = (base * Math.min(100, Number(promo.discountValue))) / 100;
  } else if (promo.discountType === 'flat') {
    raw = Number(promo.discountValue);
  }
  return Number(Math.min(base, Math.max(0, raw)).toFixed(2));
}

export async function resolveAndValidatePromoCode(rawCode, subtotalAfterBundle = 0) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { promo: null, discountAmount: 0 };

  const promo = await Promotion.findOne({ code });
  if (!promo) {
    const err = new Error(`Promo code "${code}" was not found.`);
    err.statusCode = 404;
    throw err;
  }
  const now = new Date();
  if (!promo.isActive) {
    const err = new Error(`Promo code "${code}" is currently paused.`);
    err.statusCode = 400;
    throw err;
  }
  if (promo.startsAt && new Date(promo.startsAt) > now) {
    const err = new Error(`Promo code "${code}" has not started yet.`);
    err.statusCode = 400;
    throw err;
  }
  if (promo.endsAt && new Date(promo.endsAt) < now) {
    const err = new Error(`Promo code "${code}" has expired.`);
    err.statusCode = 400;
    throw err;
  }
  if (promo.usageLimit > 0 && (promo.usedCount || 0) >= promo.usageLimit) {
    const err = new Error(`Promo code "${code}" has reached its redemption limit.`);
    err.statusCode = 400;
    throw err;
  }
  if (Number(subtotalAfterBundle) < Number(promo.minOrderAmount || 0)) {
    const err = new Error(
      `Promo code "${code}" requires a minimum order of ${promo.minOrderAmount}.`
    );
    err.statusCode = 400;
    throw err;
  }

  const discountAmount = computePromoDiscount(promo, subtotalAfterBundle);
  if (discountAmount <= 0) {
    const err = new Error(`Promo code "${code}" does not apply a discount to this order.`);
    err.statusCode = 400;
    throw err;
  }
  return { promo, discountAmount };
}

export async function listActivePromotions(_req, res, next) {
  try {
    const all = await Promotion.find({ isActive: true }).sort({ priority: -1, createdAt: -1 });
    const now = new Date();
    const promotions = all.filter((p) => isPromotionCurrentlyLive(p, now));
    return res.json({ promotions });
  } catch (err) {
    next(err);
  }
}

export async function validatePromoCode(req, res, next) {
  try {
    const { code = '', subtotal = 0 } = req.body || {};
    if (!String(code).trim()) {
      return res.status(400).json({ message: 'Enter a promo code to apply.' });
    }
    const { promo, discountAmount } = await resolveAndValidatePromoCode(code, Number(subtotal) || 0);
    return res.json({
      valid: true,
      code: promo.code,
      title: promo.title,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      discountAmount,
    });
  } catch (err) {
    next(err);
  }
}

export async function listPromotionsAdmin(_req, res, next) {
  try {
    const promotions = await Promotion.find({}).sort({ priority: -1, createdAt: -1 });
    return res.json({ promotions });
  } catch (err) {
    next(err);
  }
}

function sanitizePromoPayload(body = {}) {
  return {
    title: String(body.title || '').trim(),
    subtitle: String(body.subtitle || '').trim(),
    badgeText: String(body.badgeText || 'LIMITED DROP').trim(),
    description: String(body.description || '').trim(),
    type: ['ticker_banner', 'spotlight_banner', 'bento_ad_card', 'coupon_offer'].includes(body.type)
      ? body.type
      : 'bento_ad_card',
    code: String(body.code || '').trim().toUpperCase(),
    discountType: ['none', 'percent', 'flat'].includes(body.discountType)
      ? body.discountType
      : 'none',
    discountValue: Math.max(0, Number(body.discountValue) || 0),
    minOrderAmount: Math.max(0, Number(body.minOrderAmount) || 0),
    usageLimit: Math.max(0, Math.floor(Number(body.usageLimit) || 0)),
    mediaUrl: String(body.mediaUrl || '').trim(),
    ctaLabel: String(body.ctaLabel || 'Shop Offer').trim(),
    ctaLink: String(body.ctaLink || '/#shop-grid').trim(),
    accentColor: String(body.accentColor || '#B91C1C').trim(),
    stylePreset: ['crimson_drop', 'aurora_glass', 'gold_flash', 'neon_cyber'].includes(
      body.stylePreset
    )
      ? body.stylePreset
      : 'crimson_drop',
    startsAt: body.startsAt ? new Date(body.startsAt) : null,
    endsAt: body.endsAt ? new Date(body.endsAt) : null,
    priority: Number(body.priority) || 0,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
  };
}

export async function createPromotion(req, res, next) {
  try {
    const payload = sanitizePromoPayload(req.body);
    if (!payload.title) {
      return res.status(400).json({ message: 'Promotion title is required.' });
    }
    const promotion = await Promotion.create({
      ...payload,
      createdBy: req.user._id,
    });
    return res.status(201).json({ promotion });
  } catch (err) {
    next(err);
  }
}

export async function updatePromotion(req, res, next) {
  try {
    const existing = await Promotion.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Promotion not found.' });
    }
    const payload = sanitizePromoPayload({ ...existing.toObject(), ...req.body });
    Object.assign(existing, payload);
    await existing.save();
    return res.json({ promotion: existing });
  } catch (err) {
    next(err);
  }
}

export async function togglePromotionStatus(req, res, next) {
  try {
    const promo = await Promotion.findById(req.params.id);
    if (!promo) {
      return res.status(404).json({ message: 'Promotion not found.' });
    }
    promo.isActive = !promo.isActive;
    await promo.save();
    return res.json({ promotion: promo });
  } catch (err) {
    next(err);
  }
}

export async function deletePromotion(req, res, next) {
  try {
    const promo = await Promotion.findByIdAndDelete(req.params.id);
    if (!promo) {
      return res.status(404).json({ message: 'Promotion not found.' });
    }
    return res.json({ message: 'Promotion deleted.' });
  } catch (err) {
    next(err);
  }
}
