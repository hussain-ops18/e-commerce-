import mongoose from 'mongoose';

const promotionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Promotion title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    subtitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: [180, 'Subtitle cannot exceed 180 characters'],
    },
    badgeText: {
      type: String,
      default: 'LIMITED DROP',
      trim: true,
      maxlength: [40, 'Badge text cannot exceed 40 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [400, 'Description cannot exceed 400 characters'],
    },
    type: {
      type: String,
      enum: ['ticker_banner', 'spotlight_banner', 'bento_ad_card', 'coupon_offer'],
      default: 'bento_ad_card',
      index: true,
    },
    code: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
      maxlength: [32, 'Promo code cannot exceed 32 characters'],
    },
    discountType: {
      type: String,
      enum: ['none', 'percent', 'flat'],
      default: 'none',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    usageLimit: {
      type: Number,
      default: 0,
      min: 0,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    mediaUrl: {
      type: String,
      default: '',
      trim: true,
    },
    ctaLabel: {
      type: String,
      default: 'Shop Offer',
      trim: true,
      maxlength: [40, 'CTA label cannot exceed 40 characters'],
    },
    ctaLink: {
      type: String,
      default: '/#shop-grid',
      trim: true,
    },
    accentColor: {
      type: String,
      default: '#B91C1C',
      trim: true,
    },
    stylePreset: {
      type: String,
      enum: ['crimson_drop', 'aurora_glass', 'gold_flash', 'neon_cyber'],
      default: 'crimson_drop',
    },
    startsAt: {
      type: Date,
      default: null,
    },
    endsAt: {
      type: Date,
      default: null,
    },
    priority: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const Promotion = mongoose.model('Promotion', promotionSchema);
