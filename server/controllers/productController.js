import { Product } from '../models/Product.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { generate3dModelFromImage } from '../services/imageTo3d.js';

export async function listProducts(req, res, next) {
  try {
    const {
      q = '',
      category = '',
      featured,
      minPrice,
      maxPrice,
      sort = 'newest',
      page = 1,
      limit = 24,
      includeInactive,
    } = req.query;

    const isAdmin = req.user?.role === 'admin';
    const filter = {};

    if (!(isAdmin && includeInactive === 'true')) {
      filter.isActive = true;
    }

    if (category && category !== 'All') {
      filter.category = { $regex: new RegExp(`^${category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    }

    if (featured === 'true') {
      filter.isFeatured = true;
    }

    if (minPrice !== undefined && minPrice !== '') {
      filter.price = { ...filter.price, $gte: Number(minPrice) };
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      filter.price = { ...filter.price, $lte: Number(maxPrice) };
    }

    if (q.trim()) {
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { subtitle: regex }, { description: regex }, { category: regex }];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      rating: { ratingAverage: -1, ratingCount: -1 },
    };
    const sortQuery = sortMap[sort] || sortMap.newest;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sortQuery).skip(skip).limit(limitNum),
      Product.countDocuments(filter),
    ]);

    return res.json({
      products,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listCategories(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const match = isAdmin && req.query.includeInactive === 'true' ? {} : { isActive: true };
    const rows = await Product.aggregate([
      { $match: match },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    return res.json({
      categories: rows.map((row) => ({ name: row._id, count: row.count })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product || (!product.isActive && req.user?.role !== 'admin')) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    return res.json({ product });
  } catch (err) {
    next(err);
  }
}

const AUTOFILL_CATALOG_RULES = [
  {
    keywords: ['shirt', 'tee', 't-shirt', 'polo', 'hoodie', 'sweatshirt', 'jacket', 'jeans', 'dress', 'kurta', 'blazer'],
    category: 'Fashion',
    gstPercent: 12,
    marginPercent: 25,
    accentColor: '#1D4ED8',
    buildSubtitle: (name) => `Tailored Everyday ${name} Edition`,
    buildDescription: (name) =>
      `Crafted with breathable, pre-shrunk fabric and reinforced stitching for all-day comfort. Designed for a clean modern silhouette that pairs effortlessly across casual and smart-casual wear.`,
  },
  {
    keywords: ['shoe', 'shoes', 'sneaker', 'sneakers', 'boot', 'boots', 'loafer', 'sandal', 'heel'],
    category: 'Footwear',
    gstPercent: 12,
    marginPercent: 25,
    accentColor: '#15803D',
    buildSubtitle: (name) => `Cushioned Grip ${name}`,
    buildDescription: (name) =>
      `Engineered with responsive insole cushioning, breathable upper panels, and a high-traction outsole built for long-lasting daily wear.`,
  },
  {
    keywords: ['headphone', 'headphones', 'earbud', 'earbuds', 'speaker', 'keyboard', 'mouse', 'laptop', 'monitor', 'watch', 'smartwatch', 'charger', 'cable', 'camera', 'phone'],
    category: 'Electronics',
    gstPercent: 18,
    marginPercent: 20,
    accentColor: '#B91C1C',
    buildSubtitle: (name) => `Precision Pro ${name}`,
    buildDescription: (name) =>
      `High-efficiency hardware tuned for reliable daily performance, durable finish, and seamless plug-and-play compatibility right out of the box.`,
  },
  {
    keywords: ['bag', 'backpack', 'tote', 'wallet', 'belt', 'cap', 'sunglass', 'sunglasses', 'sleeve'],
    category: 'Accessories',
    gstPercent: 18,
    marginPercent: 25,
    accentColor: '#D97706',
    buildSubtitle: (name) => `All-Weather Utility ${name}`,
    buildDescription: (name) =>
      `Weather-resistant outer shell with thoughtfully organized compartments and heavy-duty hardware designed for daily commute and travel.`,
  },
  {
    keywords: ['lamp', 'chair', 'desk', 'mug', 'bottle', 'flask', 'candle', 'cushion', 'clock', 'planter'],
    category: 'Home',
    gstPercent: 18,
    marginPercent: 22,
    accentColor: '#CA8A04',
    buildSubtitle: (name) => `Minimalist Living ${name}`,
    buildDescription: (name) =>
      `Clean architectural form paired with durable everyday materials to elevate your home or workspace setup.`,
  },
  {
    keywords: ['perfume', 'serum', 'cream', 'cleanser', 'oil', 'lotion', 'mist', 'grooming'],
    category: 'Beauty',
    gstPercent: 18,
    marginPercent: 25,
    accentColor: '#6D28D9',
    buildSubtitle: (name) => `Signature Care ${name}`,
    buildDescription: (name) =>
      `Dermatologically tested small-batch formulation crafted with balanced botanical notes for long-lasting freshness.`,
  },
  {
    keywords: ['book', 'novel', 'journal', 'notebook', 'guide'],
    category: 'Books',
    gstPercent: 0,
    marginPercent: 20,
    accentColor: '#1F2937',
    buildSubtitle: (name) => `Curated Print ${name}`,
    buildDescription: (name) =>
      `Crisp high-contrast print edition on archival-grade paper, packaged carefully to arrive in pristine condition.`,
  },
];

export async function autofillProductDetails(req, res) {
  const rawName = String(req.body?.name || '').trim();
  if (!rawName) {
    return res.status(400).json({ message: 'Enter a product name to auto-fill details.' });
  }

  const lower = rawName.toLowerCase();
  const titleName = rawName
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const matched = AUTOFILL_CATALOG_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  if (matched) {
    return res.json({
      autofill: {
        category: matched.category,
        subtitle: matched.buildSubtitle(titleName),
        description: matched.buildDescription(titleName),
        accentColor: matched.accentColor,
        gstPercent: matched.gstPercent,
        marginPercent: matched.marginPercent,
      },
    });
  }

  return res.json({
    autofill: {
      category: 'Lifestyle',
      subtitle: `Signature ${titleName} Drop`,
      description: `Carefully curated ${titleName} crafted with dependable everyday materials, clean finish, and quality inspection before dispatch.`,
      accentColor: '#B91C1C',
      gstPercent: 18,
      marginPercent: 20,
    },
  });
}

function sanitizeSizes(rawSizes) {
  if (!Array.isArray(rawSizes)) return [];
  return rawSizes
    .map((row) => ({
      label: String(row?.label || '').trim(),
      quantity: Math.max(0, Math.floor(Number(row?.quantity) || 0)),
    }))
    .filter((row) => row.label.length > 0);
}

function sanitizeColors(rawColors) {
  if (!Array.isArray(rawColors)) return [];
  return rawColors
    .map((row) => ({
      name: String(row?.name || '').trim(),
      hex: String(row?.hex || '').trim(),
      quantity: Math.max(0, Math.floor(Number(row?.quantity) || 0)),
    }))
    .filter((row) => row.name.length > 0);
}

function resolveSyncedStock(explicitStock, sizes, colors) {
  if (explicitStock !== undefined && explicitStock !== '' && explicitStock !== null) {
    return Math.max(0, Math.floor(Number(explicitStock) || 0));
  }
  const sizeSum = sizes.reduce((sum, s) => sum + s.quantity, 0);
  const colorSum = colors.reduce((sum, c) => sum + c.quantity, 0);
  return Math.max(sizeSum, colorSum, 0);
}

export async function createProduct(req, res, next) {
  try {
    const {
      name,
      subtitle,
      description,
      category,
      price,
      basePrice,
      marginPercent,
      gstPercent,
      stock,
      lowStockThreshold,
      sizes: rawSizes,
      colors: rawColors,
      imageUrl,
      backImageUrl,
      model3dUrl,
      accentColor,
      isFeatured,
      isActive,
      autoGenerate3d,
    } = req.body;

    const sizes = sanitizeSizes(rawSizes);
    const colors = sanitizeColors(rawColors);
    const computedStock = resolveSyncedStock(stock, sizes, colors);
    const shouldAuto3d = Boolean(autoGenerate3d) && !model3dUrl && Boolean(imageUrl);

    const product = await Product.create({
      name,
      subtitle,
      description,
      category,
      price: Number(price),
      basePrice: basePrice !== undefined && basePrice !== '' && basePrice !== null ? Number(basePrice) : null,
      marginPercent: marginPercent !== undefined ? Number(marginPercent) : 20,
      gstPercent: gstPercent !== undefined ? Number(gstPercent) : 18,
      stock: computedStock,
      lowStockThreshold: lowStockThreshold !== undefined ? Number(lowStockThreshold) : 5,
      sizes,
      colors,
      imageUrl,
      backImageUrl: backImageUrl || '',
      model3dUrl: model3dUrl || '',
      model3dStatus: model3dUrl ? 'ready' : shouldAuto3d ? 'generating' : 'none',
      accentColor: accentColor || '#B91C1C',
      isFeatured: Boolean(isFeatured),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      createdBy: req.user._id,
    });

    if (shouldAuto3d) {
      void triggerBackground3dGeneration(product._id, product.imageUrl);
    }

    return res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const fields = [
      'name',
      'subtitle',
      'description',
      'category',
      'price',
      'basePrice',
      'marginPercent',
      'gstPercent',
      'stock',
      'lowStockThreshold',
      'imageUrl',
      'backImageUrl',
      'model3dUrl',
      'model3dStatus',
      'accentColor',
      'isFeatured',
      'isActive',
    ];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    }
    if (req.body.sizes !== undefined) {
      product.sizes = sanitizeSizes(req.body.sizes);
    }
    if (req.body.colors !== undefined) {
      product.colors = sanitizeColors(req.body.colors);
    }
    if (req.body.stock === undefined && (req.body.sizes !== undefined || req.body.colors !== undefined)) {
      product.stock = resolveSyncedStock(undefined, product.sizes, product.colors);
    }
    if (req.body.model3dUrl !== undefined) {
      product.model3dStatus = req.body.model3dUrl ? 'ready' : 'none';
      product.model3dError = '';
    }

    const shouldAuto3d =
      Boolean(req.body.autoGenerate3d) && !product.model3dUrl && Boolean(product.imageUrl);
    if (shouldAuto3d) {
      product.model3dStatus = 'generating';
      product.model3dError = '';
    }

    await product.save();
    if (shouldAuto3d) {
      void triggerBackground3dGeneration(product._id, product.imageUrl);
    }
    return res.json({ product });
  } catch (err) {
    next(err);
  }
}

async function triggerBackground3dGeneration(productId, imageUrl) {
  try {
    const settings = await StoreSettings.findOne({ singletonKey: 'default' }).select(
      '+hfToken +tripoApiKey +meshyApiKey'
    );
    const { model3dUrl } = await generate3dModelFromImage({
      imageUrl,
      settings: settings || {},
    });
    await Product.findByIdAndUpdate(productId, {
      model3dUrl,
      model3dStatus: 'ready',
      model3dError: '',
    });
  } catch (err) {
    await Product.findByIdAndUpdate(productId, {
      model3dStatus: 'failed',
      model3dError: err.message || '3D generation failed.',
    }).catch(() => {});
  }
}

export async function generateProduct3dModel(req, res, next) {
  const { productId, imageUrl } = req.body;
  try {
    let targetProduct = null;
    if (productId) {
      targetProduct = await Product.findById(productId);
      if (!targetProduct) {
        return res.status(404).json({ message: 'Product not found.' });
      }
    }

    const sourceImageUrl = String(imageUrl || targetProduct?.imageUrl || '').trim();
    if (!sourceImageUrl) {
      return res.status(400).json({ message: 'Product image is required to generate 3D model.' });
    }

    if (targetProduct) {
      targetProduct.model3dStatus = 'generating';
      targetProduct.model3dError = '';
      await targetProduct.save();
    }

    const settings = await StoreSettings.findOne({ singletonKey: 'default' }).select(
      '+hfToken +tripoApiKey +meshyApiKey'
    );

    const { model3dUrl, provider } = await generate3dModelFromImage({
      imageUrl: sourceImageUrl,
      settings: settings || {},
    });

    if (targetProduct) {
      targetProduct.model3dUrl = model3dUrl;
      targetProduct.model3dStatus = 'ready';
      targetProduct.model3dError = '';
      await targetProduct.save();
    }

    return res.json({
      model3dUrl,
      provider,
      product: targetProduct,
    });
  } catch (err) {
    if (productId) {
      await Product.findByIdAndUpdate(productId, {
        model3dStatus: 'failed',
        model3dError: err.message || '3D generation failed.',
      }).catch(() => {});
    }
    const statusErr = new Error(err.message || 'Could not generate 3D model.');
    statusErr.statusCode = 502;
    next(statusErr);
  }
}

export async function updateProductStock(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (req.body.sizes !== undefined) {
      product.sizes = sanitizeSizes(req.body.sizes);
    }
    if (req.body.colors !== undefined) {
      product.colors = sanitizeColors(req.body.colors);
    }
    if (req.body.lowStockThreshold !== undefined) {
      product.lowStockThreshold = Math.max(0, Math.floor(Number(req.body.lowStockThreshold) || 0));
    }
    if (req.body.stock !== undefined) {
      product.stock = Math.max(0, Math.floor(Number(req.body.stock) || 0));
    } else if (req.body.sizes !== undefined || req.body.colors !== undefined) {
      product.stock = resolveSyncedStock(undefined, product.sizes, product.colors);
    }

    await product.save();
    return res.json({ product });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    return res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function addOrUpdateReview(req, res, next) {
  try {
    const { rating, comment } = req.body;
    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5 || !comment?.trim()) {
      return res.status(400).json({ message: 'Please provide a rating (1-5) and a review comment.' });
    }

    const product = await Product.findById(req.params.id);
    if (!product || !product.isActive) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const existing = product.reviews.find((r) => r.user.toString() === req.user._id.toString());
    if (existing) {
      existing.rating = numericRating;
      existing.comment = comment.trim();
      existing.userName = req.user.name;
    } else {
      product.reviews.push({
        user: req.user._id,
        userName: req.user.name,
        rating: numericRating,
        comment: comment.trim(),
      });
    }

    product.recalculateRatings();
    await product.save();
    return res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
}

export async function deleteReview(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const review = product.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }

    const isAuthor = review.user.toString() === req.user._id.toString();
    if (!isAuthor && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: you cannot delete this review.' });
    }

    review.deleteOne();
    product.recalculateRatings();
    await product.save();
    return res.json({ product });
  } catch (err) {
    next(err);
  }
}
