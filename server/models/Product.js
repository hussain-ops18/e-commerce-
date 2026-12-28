import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    subtitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: [180, 'Subtitle cannot exceed 180 characters'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    basePrice: {
      type: Number,
      min: [0, 'Original price cannot be negative'],
      default: null,
    },
    marginPercent: {
      type: Number,
      min: [0, 'Margin cannot be negative'],
      default: 20,
    },
    gstPercent: {
      type: Number,
      min: [0, 'GST percentage cannot be negative'],
      default: 18,
    },
    stock: {
      type: Number,
      required: [true, 'Stock count is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
    },
    sizes: {
      type: [
        {
          label: { type: String, required: true, trim: true, maxlength: 40 },
          quantity: { type: Number, required: true, min: 0, default: 0 },
        },
      ],
      default: [],
    },
    colors: {
      type: [
        {
          name: { type: String, required: true, trim: true, maxlength: 40 },
          hex: { type: String, default: '', trim: true, maxlength: 20 },
          quantity: { type: Number, required: true, min: 0, default: 0 },
        },
      ],
      default: [],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    backImageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    model3dUrl: {
      type: String,
      default: '',
      trim: true,
    },
    model3dStatus: {
      type: String,
      enum: ['none', 'generating', 'ready', 'failed'],
      default: 'none',
    },
    model3dError: {
      type: String,
      default: '',
      trim: true,
    },
    accentColor: {
      type: String,
      default: '#B91C1C',
      trim: true,
      match: [/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/, 'Accent color must be a valid hex color'],
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reviews: {
      type: [reviewSchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', subtitle: 'text', description: 'text', category: 'text' });

productSchema.pre('validate', function validateMediaAndSlug(next) {
  if (!String(this.imageUrl || '').trim() && !String(this.model3dUrl || '').trim()) {
    this.invalidate('imageUrl', 'Either a product image or a .glb 3D model is required.');
  }
  if (this.isModified('name') || !this.slug) {
    const base = (this.name || 'product')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const suffix = this._id ? this._id.toString().slice(-6) : Math.random().toString(36).slice(2, 8);
    this.slug = `${base || 'product'}-${suffix}`;
  }
  next();
});

productSchema.methods.recalculateRatings = function recalculateRatings() {
  if (!this.reviews.length) {
    this.ratingAverage = 0;
    this.ratingCount = 0;
    return;
  }
  const sum = this.reviews.reduce((acc, r) => acc + r.rating, 0);
  this.ratingCount = this.reviews.length;
  this.ratingAverage = Number((sum / this.ratingCount).toFixed(1));
};

export const Product = mongoose.model('Product', productSchema);
