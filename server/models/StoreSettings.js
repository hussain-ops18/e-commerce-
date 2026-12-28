import mongoose from 'mongoose';

const storyChapterSchema = new mongoose.Schema(
  {
    stepNumber: { type: String, required: true, trim: true },
    eyebrow: { type: String, default: '', trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    accentColor: { type: String, default: '#B91C1C', trim: true },
    imageUrl: { type: String, default: '', trim: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  },
  { _id: false }
);

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const storeSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'default',
      unique: true,
    },
    storeName: {
      type: String,
      default: 'KARTVAULT',
      trim: true,
    },
    tagline: {
      type: String,
      default: 'CURATED DROPS. REAL STOCK. FAST TRACKING.',
      trim: true,
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true,
    },
    currencyCode: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    currencySymbol: {
      type: String,
      default: '₹',
      trim: true,
    },
    shippingFee: {
      type: Number,
      default: 49,
      min: 0,
    },
    freeShippingThreshold: {
      type: Number,
      default: 499,
      min: 0,
    },
    enableCOD: {
      type: Boolean,
      default: true,
    },
    enableUPI: {
      type: Boolean,
      default: true,
    },
    upiId: {
      type: String,
      default: '',
      trim: true,
    },
    upiPayUrl: {
      type: String,
      default: '',
      trim: true,
    },
    upiQrCodeUrl: {
      type: String,
      default: '',
      trim: true,
    },
    upiMerchantName: {
      type: String,
      default: '',
      trim: true,
    },
    upiQrMode: {
      type: String,
      enum: ['auto', 'upload'],
      default: 'auto',
    },
    bundleEnabled: {
      type: Boolean,
      default: true,
    },
    bundleTitle: {
      type: String,
      default: 'BUILD YOUR 3 PACK',
      trim: true,
    },
    bundleSize: {
      type: Number,
      default: 3,
      min: 2,
      max: 10,
    },
    bundleDiscountAmount: {
      type: Number,
      default: 100,
      min: 0,
    },
    heroHeading: {
      type: String,
      default: 'FEATURED DROPS',
      trim: true,
    },
    catalogHeading: {
      type: String,
      default: 'GRAB YOUR PICK',
      trim: true,
    },
    carouselHeading: {
      type: String,
      default: 'PICK YOUR FAVORITE',
      trim: true,
    },
    newsletterHeading: {
      type: String,
      default: 'FIRST DIBS ON NEW DROPS',
      trim: true,
    },
    storyChapters: {
      type: [storyChapterSchema],
      default: [
        {
          stepNumber: '01',
          eyebrow: 'CHAPTER 01 — QUALITY FIRST',
          title: 'BUILT TO LAST',
          description:
            'Every product in our catalog is hand-picked, inspected, and stocked directly by our store team with zero third-party guesswork.',
          accentColor: '#B91C1C',
        },
        {
          stepNumber: '02',
          eyebrow: 'CHAPTER 02 — TRANSPARENT PRICING',
          title: 'DIRECT TO YOU',
          description:
            'Honest pricing, real-time inventory counts, and bundle savings calculated cleanly at checkout.',
          accentColor: '#9A3412',
        },
        {
          stepNumber: '03',
          eyebrow: 'CHAPTER 03 — FLEXIBLE PAY',
          title: 'UPI OR CASH ON DELIVERY',
          description:
            'Pay instantaneously via our verified store UPI ID & QR code or choose Cash on Delivery at checkout.',
          accentColor: '#7C2D12',
        },
        {
          stepNumber: '04',
          eyebrow: 'CHAPTER 04 — LIVE TIMELINE',
          title: 'TRACK EVERY STEP',
          description:
            'Follow your order from confirmation and packing to dispatch and doorstep delivery in real time.',
          accentColor: '#881337',
        },
      ],
    },
    faqs: {
      type: [faqSchema],
      default: [
        {
          question: 'How do I pay using UPI or Cash on Delivery?',
          answer:
            'At checkout, choose Cash on Delivery or UPI. When selecting UPI, scan the store QR code or copy our UPI ID and enter your UTR reference for verification.',
          order: 1,
        },
        {
          question: 'How does the 3-Pack Bundle discount work?',
          answer:
            'Pick the configured number of eligible products in the Bundle Builder to unlock an instant discount automatically validated at checkout.',
          order: 2,
        },
        {
          question: 'How can I track or cancel my order?',
          answer:
            'Open My Orders or visit Track Order with your Order Number. Orders still in Pending status can be cancelled in one click and stock is restored immediately.',
          order: 3,
        },
      ],
    },
    sectionSnapshots: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      select: false,
    },
    ai3dProvider: {
      type: String,
      enum: ['auto', 'huggingface', 'tripo', 'meshy'],
      default: 'auto',
    },
    hfToken: {
      type: String,
      default: '',
      select: false,
    },
    tripoApiKey: {
      type: String,
      default: '',
      select: false,
    },
    meshyApiKey: {
      type: String,
      default: '',
      select: false,
    },
    adminPinHash: {
      type: String,
      default: '',
      select: false,
    },
    adminPinCustomized: {
      type: Boolean,
      default: false,
    },
    adminAutoLockMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 120,
    },
  },
  { timestamps: true }
);

export const StoreSettings = mongoose.model('StoreSettings', storeSettingsSchema);
