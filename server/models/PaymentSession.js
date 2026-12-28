import mongoose from 'mongoose';

const paymentSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderPayload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currencyCode: {
      type: String,
      default: 'INR',
    },
    currencySymbol: {
      type: String,
      default: '₹',
    },
    upiId: {
      type: String,
      default: '',
    },
    upiUri: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['awaiting_payment', 'paid', 'expired'],
      default: 'awaiting_payment',
      index: true,
    },
    utrRef: {
      type: String,
      default: '',
      trim: true,
    },
    completedOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

export const PaymentSession = mongoose.model('PaymentSession', paymentSessionSchema);
