import { Heart, Plus, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DStage } from '../common/Product3DStage';
import { ProductThumbnail } from '../common/ProductThumbnail';

export function CatalogGrid({ products, categories, onQuickEdit, onInspectProduct }) {
  const { settings, formatPrice } = useSettings();
  const { addItem } = useCart();
  const { isInWishlist, toggleWishlist } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [toast, setToast] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      const catMatch =
        selectedCategory === 'All' ||
        p.category?.toLowerCase() === selectedCategory.toLowerCase();
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.subtitle?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      list = [...list].sort((a, b) => (b.ratingAverage || 0) - (a.ratingAverage || 0));
    }
    return list;
  }, [products, search, selectedCategory, sortBy]);

  async function handleWishlist(e, productId) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const added = await toggleWishlist(productId);
      setToast(added ? 'Saved to wishlist' : 'Removed from wishlist');
      setTimeout(() => setToast(''), 2200);
    } catch (err) {
      if (err.requiresAuth) {
        navigate('/login');
      }
    }
  }

  return (
    <section id="shop-grid" className="bg-[#F5F0E8] text-[#141210] py-20 px-4 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-black/55">
                THE CATALOG · {products.length} LIVE ITEMS
              </p>
              {onQuickEdit && (
                <AdminEditPill
                  label="Edit Catalog"
                  onClick={() => onQuickEdit({ type: 'section', section: 'catalog' })}
                />
              )}
            </div>
            <h2 className="font-display text-5xl sm:text-7xl font-black uppercase leading-[0.9] tracking-tight">
              {settings.catalogHeading || 'GRAB YOUR PICK'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-black/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full rounded-full border border-black/15 bg-white pl-10 pr-4 py-2.5 text-xs font-medium focus:border-[#141210] focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-full border border-black/15 bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider focus:border-[#141210] focus:outline-none cursor-pointer"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-8">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#141210] text-white'
                : 'bg-white border border-black/10 text-[#141210]/75 hover:border-black/30'
            }`}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                selectedCategory.toLowerCase() === cat.name.toLowerCase()
                  ? 'bg-[#141210] text-white'
                  : 'bg-white border border-black/10 text-[#141210]/75 hover:border-black/30'
              }`}
            >
              {cat.name} ({cat.count})
            </button>
          ))}
          {toast && (
            <span className="ml-auto rounded-full bg-[#141210] text-[#FACC15] px-3 py-1 text-[11px] font-bold">
              {toast}
            </span>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-black/20 bg-white/60 p-14 text-center">
            <p className="font-display text-3xl font-black uppercase text-[#141210]/80">
              No matching products
            </p>
            <p className="text-xs text-black/55 mt-1">
              {products.length === 0
                ? 'Products added by the Admin will appear here immediately.'
                : 'Try adjusting your search or category filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filtered.map((product) => {
              const saved = isInWishlist(product._id);
              const outOfStock = product.stock <= 0;
              const lowStock =
                !outOfStock && product.stock <= (product.lowStockThreshold ?? 5);

              return (
                <Product3DStage key={product._id} maxTilt={10} elevateZ={26} className="h-full">
                  <div
                    style={{ backgroundColor: product.accentColor || '#B91C1C' }}
                    className="group relative h-full w-full flex flex-col justify-between rounded-[24px] p-4 sm:p-5 text-white shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onInspectProduct
                            ? onInspectProduct(product)
                            : navigate(`/products/${product._id}`)
                        }
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-white/75">
                          {product.category}
                        </p>
                        <h3 className="font-display text-2xl sm:text-3xl font-black uppercase leading-[0.95] mt-0.5 line-clamp-2 group-hover:underline">
                          {product.name}
                        </h3>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {onQuickEdit && (
                          <AdminEditPill
                            label=""
                            className="!px-2 !py-2"
                            onClick={() => onQuickEdit({ type: 'product', product })}
                          />
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleWishlist(e, product._id)}
                          aria-label="Toggle wishlist"
                          className={`rounded-full p-2 backdrop-blur transition cursor-pointer ${
                            saved
                              ? 'bg-white text-[#B91C1C]'
                              : 'bg-black/20 text-white/85 hover:bg-black/40'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onInspectProduct
                          ? onInspectProduct(product)
                          : navigate(`/products/${product._id}`)
                      }
                      className="my-5 h-36 sm:h-44 w-full flex items-center justify-center preserve-3d cursor-pointer"
                    >
                      <ProductThumbnail
                        src={product.imageUrl}
                        hasModel={Boolean(product.model3dUrl)}
                        alt={product.name}
                        style={{ transform: 'translateZ(24px)' }}
                        className="max-h-full max-w-full object-contain drop-shadow-[0_22px_26px_rgba(0,0,0,0.5)] group-hover:scale-105 group-hover:-rotate-3 transition-transform duration-300"
                      />
                    </button>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider ${
                            outOfStock
                              ? 'bg-black/50 text-white/75'
                              : lowStock
                                ? 'bg-[#FACC15] text-[#141210]'
                                : 'bg-white/20 text-white'
                          }`}
                        >
                          {outOfStock
                            ? 'Sold Out'
                            : lowStock
                              ? `Only ${product.stock} left`
                              : 'In Stock'}
                        </span>

                        {product.ratingCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-white/90">
                            <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
                            {product.ratingAverage}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-mono-tabular text-lg font-extrabold">
                          {formatPrice(product.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addItem(product, 1)}
                          disabled={outOfStock}
                          className="inline-flex items-center gap-1 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] disabled:opacity-40 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </Product3DStage>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
