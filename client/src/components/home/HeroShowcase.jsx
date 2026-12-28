import { ArrowDown, ChevronLeft, ChevronRight, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DViewer } from '../common/Product3DViewer';
import { ProductThumbnail } from '../common/ProductThumbnail';

export function HeroShowcase({ products, onQuickEdit, onInspectProduct }) {
  const { settings, formatPrice } = useSettings();
  const { addItem } = useCart();
  const { isAdmin } = useAuth();

  const featured = products.filter((p) => p.isFeatured);
  const showcaseList = featured.length > 0 ? featured : products.slice(0, 7);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (activeIndex >= showcaseList.length && showcaseList.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, showcaseList.length]);

  const activeProduct = showcaseList[activeIndex] || null;
  const bgColor = activeProduct?.accentColor || '#8B0E1A';

  function prevSlide() {
    if (!showcaseList.length) return;
    setActiveIndex((prev) => (prev - 1 + showcaseList.length) % showcaseList.length);
  }

  function nextSlide() {
    if (!showcaseList.length) return;
    setActiveIndex((prev) => (prev + 1) % showcaseList.length);
  }

  return (
    <section
      className="relative min-h-[92vh] w-full overflow-hidden text-white flex flex-col justify-between pt-24 pb-8 px-4 sm:px-8 transition-colors duration-700"
      style={{
        background: `radial-gradient(circle at 50% 44%, ${bgColor} 0%, #160708 100%)`,
      }}
    >
      <div className="pointer-events-none absolute inset-0 hero-rings opacity-90" />

      {/* Top Eyebrow + Admin Inline Edit */}
      <div className="relative z-10 mx-auto max-w-6xl w-full flex items-center justify-between gap-3 text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-white/75 pt-2">
        <div className="flex items-center gap-3">
          <span>{settings.heroHeading || 'FEATURED DROPS'}</span>
          {onQuickEdit && (
            <AdminEditPill
              label="Edit Hero"
              onClick={() => onQuickEdit({ type: 'section', section: 'hero' })}
            />
          )}
        </div>
        <span>
          {showcaseList.length > 0
            ? `${String(activeIndex + 1).padStart(2, '0')} / ${String(showcaseList.length).padStart(2, '0')}`
            : '00 / 00'}
        </span>
      </div>

      {/* Main Spotlight Fan / 3D Stage */}
      {showcaseList.length === 0 ? (
        <div className="relative z-10 mx-auto my-auto max-w-xl text-center py-16">
          <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#FACC15] mb-3">
            Live Storefront Ready
          </p>
          <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none mb-4">
            {settings.storeName}
          </h1>
          <p className="text-sm text-white/75 mb-6">
            No products have been added yet.{' '}
            {isAdmin
              ? 'Open the Admin Console to add real products with images and colors.'
              : 'Check back soon for new drops.'}
          </p>
          {isAdmin && (
            <Link
              to="/admin/products"
              className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] text-[#141210] px-6 py-3 text-xs font-extrabold uppercase tracking-wider hover:bg-white transition"
            >
              <ShieldCheck className="h-4 w-4" />
              Add First Product in Admin
            </Link>
          )}
        </div>
      ) : (
        <div className="relative z-10 mx-auto max-w-6xl w-full my-auto flex flex-col items-center">
          {/* 3D Perspective Fan */}
          <div
            style={{ perspective: '1300px' }}
            className="relative w-full flex items-center justify-center gap-3 sm:gap-6 py-6 min-h-[290px] sm:min-h-[350px]"
          >
            {showcaseList.map((prod, idx) => {
              const offset = idx - activeIndex;
              const absOffset = Math.abs(offset);
              const isCenter = offset === 0;
              const scale = isCenter ? 1.12 : Math.max(0.68, 0.9 - absOffset * 0.1);
              const translateY = isCenter ? -10 : absOffset * 14;
              const rotateY = offset * -14;
              const rotateZ = offset * 4;
              const hideFar =
                absOffset > 3 ? 'hidden lg:flex' : absOffset > 1 ? 'hidden sm:flex' : 'flex';

              return (
                <div
                  key={prod._id}
                  onClick={() => (isCenter && onInspectProduct ? onInspectProduct(prod) : setActiveIndex(idx))}
                  style={{
                    transform: `translateY(${translateY}px) scale(${scale}) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
                    zIndex: 20 - absOffset,
                  }}
                  className={`${hideFar} flex-col items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                    isCenter ? 'opacity-100' : 'opacity-65 hover:opacity-90'
                  }`}
                >
                  {isCenter ? (
                    <div className="h-56 w-52 sm:h-80 sm:w-76">
                      <Product3DViewer
                        imageUrl={prod.imageUrl}
                        backImageUrl={prod.backImageUrl}
                        model3dUrl={prod.model3dUrl}
                        model3dStatus={prod.model3dStatus}
                        accentColor={prod.accentColor}
                        spinning
                        interactive={false}
                      />
                    </div>
                  ) : (
                    <div className="relative h-44 w-36 sm:h-60 sm:w-48 flex items-center justify-center">
                      <ProductThumbnail
                        src={prod.imageUrl}
                        hasModel={Boolean(prod.model3dUrl)}
                        alt={prod.name}
                        className="max-h-full max-w-full object-contain drop-shadow-[0_20px_25px_rgba(0,0,0,0.5)]"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Active Title & Controls */}
          <div className="text-center max-w-2xl px-4">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-white/75 mb-1">
              {activeProduct.category} {activeProduct.subtitle ? `· ${activeProduct.subtitle}` : ''}
            </p>
            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-black uppercase leading-[0.92] tracking-tight drop-shadow-sm">
              {activeProduct.name}
            </h1>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous featured product"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 backdrop-blur transition cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => addItem(activeProduct, 1)}
                disabled={activeProduct.stock <= 0}
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] disabled:opacity-45 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider shadow-xl transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {activeProduct.stock > 0
                  ? `Add to Bag · ${formatPrice(activeProduct.price)}`
                  : 'Out of Stock'}
              </button>

              {onInspectProduct ? (
                <button
                  type="button"
                  onClick={() => onInspectProduct(activeProduct)}
                  className="inline-flex items-center rounded-full bg-black/35 hover:bg-black/55 border border-white/20 px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer"
                >
                  Inspect 3D Card
                </button>
              ) : (
                <Link
                  to={`/products/${activeProduct._id}`}
                  className="inline-flex items-center rounded-full bg-black/35 hover:bg-black/55 border border-white/20 px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition"
                >
                  View 3D Details
                </Link>
              )}

              {onQuickEdit && (
                <AdminEditPill
                  label="Edit Product"
                  onClick={() => onQuickEdit({ type: 'product', product: activeProduct })}
                />
              )}

              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next featured product"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 backdrop-blur transition cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Scroll Cue */}
      <div className="relative z-10 mx-auto max-w-6xl w-full flex items-center justify-between text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-white/70">
        <span>{settings.tagline}</span>
        <button
          type="button"
          onClick={() => document.getElementById('shop-grid')?.scrollIntoView({ behavior: 'smooth' })}
          className="inline-flex items-center gap-1.5 hover:text-white transition cursor-pointer"
        >
          Scroll to explore
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}
