import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: '' },
    model3dUrl: { type: String, default: '' },
    selectedSize: { type: String, default: '', trim: true },
    selectedColor: { type: String, default: '', trim: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderBundleItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: '' },
  },
  { _id: false }
);

const orderBundleSchema = new mongoose.Schema(
  {
    bundleId: { type: String, required: true },
    products: { type: [orderBundleItemSchema], required: true },
    discountAmount: { type: Number, required: true, min: 0 },
    bundleTotal: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const trackingEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      required: true,
    },
    note: { type: String, default: '', trim: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      default: [],
    },
    bundles: {
      type: [orderBundleSchema],
      default: [],
    },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, default: '', trim: true, lowercase: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, default: 'India', trim: true },
    },
    currencyCode: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' },
    subtotal: { type: Number, required: true, min: 0 },
    bundleDiscount: { type: Number, default: 0, min: 0 },
    promoCode: { type: String, default: '', trim: true, uppercase: true },
    promoDiscount: { type: Number, default: 0, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cod', 'upi'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'verification_pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    upiTransactionRef: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    trackingHistory: {
      type: [trackingEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
