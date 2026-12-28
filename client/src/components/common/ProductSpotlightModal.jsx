import { ArrowUpRight, Heart, Minus, Plus, RotateCw, ShoppingBag, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DViewer } from './Product3DViewer';
import { ProductVariantSelectors } from './ProductVariantSelectors';
import { getVariantStock, resolveDefaultVariants } from '../../utils/variants';

/**
 * Brings a clicked product up front and close in 360° 3D beside a crystal-clear
 * frosted glassmorphism detail card with Add to Bag & Wishlist actions.
 */
export function ProductSpotlightModal({ product, onClose, onQuickEdit }) {
  const { isInWishlist, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const { formatPrice } = useSettings();
  const navigate = useNavigate();

  const [qty, setQty] = useState(1);
  const [spin360, setSpin360] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');

  useEffect(() => {
    const defaults = resolveDefaultVariants(product);
    setSelectedSize(defaults.selectedSize);
    setSelectedColor(defaults.selectedColor);
    setQty(1);
    setSpin360(true);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [product, onClose]);

  if (!product) return null;

  const effectiveStock = getVariantStock(product, selectedSize, selectedColor);
  const outOfStock = effectiveStock <= 0;
  const saved = isInWishlist(product._id);
  const accent = product.accentColor || '#B91C1C';

  async function handleWishlist() {
    try {
      await toggleWishlist(product._id);
    } catch (err) {
      if (err.requiresAuth) {
        onClose();
        navigate('/login');
      }
    }
  }

  async function handleAdd() {
    await addItem(product, qty, true, {
      selectedSize,
      selectedColor,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
      {/* Tinted Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 backdrop-blur-xl transition-opacity"
        style={{
          background: `radial-gradient(circle at 32% 48%, ${accent}cc 0%, rgba(16, 12, 12, 0.92) 72%)`,
        }}
      />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
        {/* Close Pill */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product spotlight"
          className="fixed top-5 right-5 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white text-white hover:text-[#141210] border border-white/25 backdrop-blur-md transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left: Up-Front 3D Model / 2.5D Studio Showcase */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative min-h-[320px] sm:min-h-[440px]">
          <div className="w-72 h-72 sm:w-[420px] sm:h-[420px]">
            <Product3DViewer
              imageUrl={product.imageUrl}
              backImageUrl={product.backImageUrl}
              model3dUrl={product.model3dUrl}
              model3dStatus={product.model3dStatus}
              accentColor={accent}
              spinning={spin360}
              interactive
            />
          </div>

          <button
            type="button"
            onClick={() => setSpin360((s) => !s)}
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-md border transition cursor-pointer ${
              spin360
                ? 'bg-[#FACC15] text-[#141210] border-[#FACC15]'
                : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${spin360 ? 'animate-spin' : ''}`} />
            {product.model3dUrl
              ? spin360
                ? '360° 3D Model · Drag to Orbit'
                : 'Resume 360° Spin'
              : spin360
                ? 'Floating Motion · Hover to Tilt'
                : 'Resume Float'}
          </button>
        </div>

        {/* Right: Crystal-Clear Frosted Glass Card */}
        <div className="lg:col-span-6 rounded-[32px] bg-white/14 backdrop-blur-2xl border border-white/30 shadow-[0_32px_64px_rgba(0,0,0,0.45)] p-6 sm:p-8 text-white space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                {product.category}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                  outOfStock
                    ? 'bg-red-500/80 text-white'
                    : 'bg-emerald-400/25 border border-emerald-300/40 text-emerald-100'
                }`}
              >
                {outOfStock ? 'Out of Stock' : `${effectiveStock} in stock`}
              </span>
              {product.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-3 py-1 text-[11px] font-bold">
                  <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#FACC15]" />
                  {product.ratingAverage} ({product.ratingCount})
                </span>
              )}
            </div>

            {onQuickEdit && (
              <AdminEditPill
                label="Edit"
                onClick={() => {
                  onClose();
                  onQuickEdit({ type: 'product', product });
                }}
              />
            )}
          </div>

          <div>
            <h2 className="font-display text-4xl sm:text-6xl font-black uppercase leading-[0.92]">
              {product.name}
            </h2>
            {product.subtitle && (
              <p className="text-sm font-semibold text-white/80 mt-1">{product.subtitle}</p>
            )}
          </div>

          <div className="flex items-baseline gap-3">
            <span className="font-mono-tabular text-3xl sm:text-4xl font-black text-[#FACC15]">
              {formatPrice(product.price)}
            </span>
            {product.gstPercent !== undefined && (
              <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-white/70">
                Incl. {product.gstPercent}% GST
              </span>
            )}
          </div>

          <p className="text-sm text-white/85 leading-relaxed max-h-36 overflow-y-auto pr-1">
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
            variant="glass"
          />

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-full bg-black/30 border border-white/25 px-2 py-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-2 hover:text-[#FACC15] cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-tabular px-3.5 text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(effectiveStock || 1, q + 1))}
                disabled={outOfStock || qty >= effectiveStock}
                className="p-2 hover:text-[#FACC15] disabled:opacity-35 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock}
              className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] disabled:opacity-40 px-6 py-3.5 text-xs font-black uppercase tracking-wider shadow-xl transition cursor-pointer"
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
                  : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
              }`}
            >
              <Heart className={`h-5 w-5 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="pt-2 border-t border-white/20 flex items-center justify-between text-xs">
            <Link
              to={`/products/${product._id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-white/85 hover:text-[#FACC15] transition"
            >
              Full Page &amp; Reviews
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <span className="font-mono-tabular text-[11px] text-white/60">ESC to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
