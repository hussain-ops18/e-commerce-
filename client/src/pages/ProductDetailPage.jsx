import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  RotateCw,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdminEditPill, AdminQuickEditDrawer } from '../components/admin/AdminQuickEditDrawer';
import { Product3DViewer } from '../components/common/Product3DViewer';
import { ProductVariantSelectors } from '../components/common/ProductVariantSelectors';
import { FooterNewsletter } from '../components/home/FaqAndFooter';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { productsApi } from '../services/api';
import { getVariantStock, resolveDefaultVariants } from '../utils/variants';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, isInWishlist, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const { formatPrice } = useSettings();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [spin3d, setSpin3d] = useState(true);
  const [quickEditTarget, setQuickEditTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(async () => {
    try {
      const data = await productsApi.get(id);
      setProduct(data.product);
      const defaults = resolveDefaultVariants(data.product);
      setSelectedSize(defaults.selectedSize);
      setSelectedColor(defaults.selectedColor);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  async function handleWishlist() {
    try {
      await toggleWishlist(product._id);
    } catch (err) {
      if (err.requiresAuth) navigate('/login');
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    setReviewMsg('');
    try {
      const data = await productsApi.addReview(product._id, { rating, comment });
      setProduct(data.product);
      setComment('');
      setReviewMsg('Review saved!');
    } catch (err) {
      setReviewMsg(err.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleDeleteReview(reviewId) {
    try {
      const data = await productsApi.deleteReview(product._id, reviewId);
      setProduct(data.product);
    } catch {
      // Ignore
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] pt-32 flex justify-center">
        <span className="font-mono-tabular text-xs uppercase tracking-widest text-black/55">
          Loading product...
        </span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] pt-32 px-6 text-center">
        <h1 className="font-display text-5xl font-black uppercase mb-3">Product Not Found</h1>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#141210] text-white px-6 py-3 text-xs font-bold uppercase tracking-wider"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalog
        </Link>
      </div>
    );
  }

  const effectiveStock = getVariantStock(product, selectedSize, selectedColor);
  const outOfStock = effectiveStock <= 0;
  const saved = isInWishlist(product._id);

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 pt-28 pb-20">
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/#shop-grid"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-black/65 hover:text-[#141210]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Shop
          </Link>

          <AdminEditPill
            label="Edit Product"
            onClick={() => setQuickEditTarget({ type: 'product', product })}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left 3D Visual Card */}
          <div
            style={{
              background: `radial-gradient(circle at 50% 45%, ${product.accentColor || '#B91C1C'} 0%, #160708 100%)`,
            }}
            className="lg:col-span-6 rounded-[32px] p-6 sm:p-10 flex items-center justify-center min-h-[380px] sm:min-h-[480px] shadow-2xl relative overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-0 hero-rings opacity-60" />

            <div className="relative z-10 w-full h-80 sm:h-96">
              <Product3DViewer
                imageUrl={product.imageUrl}
                backImageUrl={product.backImageUrl}
                model3dUrl={product.model3dUrl}
                model3dStatus={product.model3dStatus}
                accentColor={product.accentColor}
                spinning={spin3d}
                interactive
              />
            </div>

            {/* 3D Spin Toggle Pill */}
            <button
              type="button"
              onClick={() => setSpin3d((s) => !s)}
              className={`absolute bottom-5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-md border transition cursor-pointer ${
                spin3d
                  ? 'bg-[#FACC15] text-[#141210] border-[#FACC15]'
                  : 'bg-black/40 text-white border-white/20 hover:bg-black/60'
              }`}
            >
              <RotateCw className={`h-3.5 w-3.5 ${spin3d ? 'animate-spin' : ''}`} />
              {product.model3dUrl
                ? spin3d
                  ? '360° 3D Model · Drag to Orbit'
                  : 'Resume 360° Spin'
                : spin3d
                  ? 'Floating Motion · Hover to Tilt'
                  : 'Resume Float'}
            </button>
          </div>

          {/* Right Details */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="rounded-full bg-black/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                  {product.category}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                    outOfStock
                      ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {outOfStock ? 'Out of Stock' : `${effectiveStock} in stock`}
                </span>
                {product.ratingCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold border border-black/10">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {product.ratingAverage} ({product.ratingCount})
                  </span>
                )}
              </div>

              <h1 className="font-display text-5xl sm:text-6xl font-black uppercase leading-[0.95]">
                {product.name}
              </h1>
              {product.subtitle && (
                <p className="text-sm font-semibold text-black/60 mt-1">{product.subtitle}</p>
              )}
            </div>

            <div className="font-mono-tabular text-3xl font-extrabold">
              {formatPrice(product.price)}
            </div>

            <p className="text-sm sm:text-base text-black/75 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>

            <ProductVariantSelectors
              sizes={product.sizes}
              colors={product.colors}
              selectedSize={selectedSize}
              selectedColor={selectedColor}
              onSelectSize={(nextSize) => {
                setSelectedSize(nextSize);
                const nextCap = getVariantStock(product, nextSize, selectedColor);
                setQty((q) => Math.max(1, Math.min(q, nextCap || 1)));
              }}
              onSelectColor={(nextColor) => {
                setSelectedColor(nextColor);
                const nextCap = getVariantStock(product, selectedSize, nextColor);
                setQty((q) => Math.max(1, Math.min(q, nextCap || 1)));
              }}
              variant="light"
            />

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-full border border-black/20 bg-white px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2 hover:text-[#B91C1C] cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular px-4 text-sm font-bold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(effectiveStock || 1, q + 1))}
                  disabled={outOfStock || qty >= effectiveStock}
                  className="p-2 hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => addItem(product, qty, true, { selectedSize, selectedColor })}
                disabled={outOfStock}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-full bg-[#141210] text-white hover:bg-[#B91C1C] disabled:opacity-40 px-7 py-3.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                {outOfStock ? 'Sold Out' : 'Add to Bag'}
              </button>

              <button
                type="button"
                onClick={handleWishlist}
                aria-label="Wishlist"
                className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition cursor-pointer ${
                  saved
                    ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                    : 'bg-white border-black/15 text-[#141210] hover:border-black'
                }`}
              >
                <Heart className={`h-5 w-5 ${saved ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-16 pt-12 border-t border-black/10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display text-4xl font-black uppercase mb-2">
              Customer Reviews
            </h2>
            <p className="text-xs text-black/60 mb-6">
              Verified buyer ratings and feedback.
            </p>

            <form
              onSubmit={handleReviewSubmit}
              className="rounded-3xl bg-white border border-black/10 p-6 space-y-4 shadow-xs"
            >
              <h3 className="text-sm font-extrabold uppercase tracking-wider">Write a Review</h3>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1.5">
                  Rating
                </label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-black/20'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1.5">
                  Your Review
                </label>
                <textarea
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share quality, fit, or delivery impressions..."
                  className="w-full rounded-2xl border border-black/15 px-4 py-3 text-sm focus:border-[#141210] focus:outline-none"
                />
              </div>

              {reviewMsg && <p className="text-xs font-semibold text-[#15803D]">{reviewMsg}</p>}

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full rounded-full bg-[#141210] text-white py-3 text-xs font-bold uppercase tracking-wider hover:bg-[#B91C1C] transition cursor-pointer"
              >
                {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Login to Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {product.reviews?.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-black/20 bg-white/60 p-10 text-center text-xs text-black/55">
                No reviews yet. Be the first to review this product.
              </div>
            ) : (
              product.reviews.map((rev) => {
                const canDelete = isAdmin || (user && rev.user === user._id);
                return (
                  <div
                    key={rev._id}
                    className="rounded-3xl bg-white border border-black/10 p-5 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <p className="font-bold text-sm">{rev.userName}</p>
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < rev.rating
                                  ? 'fill-[#F59E0B] text-[#F59E0B]'
                                  : 'text-black/15'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-[11px] text-black/45">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(rev._id)}
                            className="text-black/40 hover:text-[#B91C1C] cursor-pointer"
                            title="Delete review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-black/75">{rev.comment}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <FooterNewsletter products={[product]} />

      <AdminQuickEditDrawer
        target={quickEditTarget}
        onClose={() => setQuickEditTarget(null)}
        onProductSaved={(updated) => setProduct(updated)}
      />
    </div>
  );
}
