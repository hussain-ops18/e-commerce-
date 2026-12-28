import { ArrowRight, Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { ProductThumbnail } from '../components/common/ProductThumbnail';
import { getCartLineKey, getVariantStock } from '../utils/variants';

export function CartPage() {
  const { items, bundles, totals, updateItemQty, removeItem, removeBundle } = useCart();
  const { settings, formatPrice } = useSettings();

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none mb-8">
          Shopping Bag ({totals.itemCount})
        </h1>

        {items.length === 0 && bundles.length === 0 ? (
          <div className="rounded-3xl bg-white border border-black/10 p-12 text-center shadow-xs">
            <ShoppingBag className="h-10 w-10 mx-auto text-black/30 mb-3" />
            <h2 className="font-display text-3xl font-black uppercase mb-2">Your bag is empty</h2>
            <p className="text-sm text-black/60 mb-6">
              Browse the storefront or build a discounted custom bundle.
            </p>
            <Link
              to="/#shop-grid"
              className="inline-flex items-center gap-2 rounded-full bg-[#141210] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider hover:bg-[#B91C1C] transition"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              {items.map((entry) => {
                const prod = entry.product;
                if (!prod) return null;
                const lineKey = getCartLineKey(entry);
                const maxStock = getVariantStock(prod, entry.selectedSize, entry.selectedColor);
                return (
                  <div
                    key={lineKey}
                    className="flex gap-4 rounded-3xl bg-white border border-black/10 p-4 shadow-xs"
                  >
                    <div
                      className="h-24 w-24 shrink-0 rounded-2xl p-2 flex items-center justify-center"
                      style={{ backgroundColor: prod.accentColor || '#B91C1C' }}
                    >
                      <ProductThumbnail
                        src={prod.imageUrl}
                        hasModel={Boolean(prod.model3dUrl)}
                        alt={prod.name}
                        className="h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/products/${prod._id}`}
                            className="font-bold text-base hover:underline"
                          >
                            {prod.name}
                          </Link>
                          <p className="text-xs text-black/55">
                            {prod.category} · {formatPrice(prod.price)} each
                          </p>
                          {(entry.selectedSize || entry.selectedColor) && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {entry.selectedSize && (
                                <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 text-[10px] font-bold uppercase text-black/75">
                                  Size: {entry.selectedSize}
                                </span>
                              )}
                              {entry.selectedColor && (
                                <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 text-[10px] font-bold text-black/75">
                                  Color: {entry.selectedColor}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(lineKey)}
                          className="text-black/40 hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center rounded-full border border-black/15 bg-[#F5F0E8] px-2 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateItemQty(lineKey, entry.quantity - 1)}
                            className="p-1.5 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono-tabular px-3 text-xs font-bold">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateItemQty(lineKey, entry.quantity + 1)}
                            disabled={entry.quantity >= maxStock}
                            className="p-1.5 disabled:opacity-30 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-mono-tabular text-base font-extrabold">
                          {formatPrice(prod.price * entry.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {bundles.map((bundle, idx) => {
                const rawSum = (bundle.products || []).reduce((acc, p) => acc + Number(p?.price || 0), 0);
                const disc = settings.bundleEnabled
                  ? Math.min(Number(settings.bundleDiscountAmount || 0), rawSum)
                  : 0;
                const finalSum = Math.max(0, rawSum - disc);
                return (
                  <div
                    key={bundle.bundleId}
                    className="rounded-3xl bg-[#141210] text-white p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#FACC15]" />
                        <span className="font-display text-xl font-black uppercase">
                          Custom Pack #{idx + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBundle(bundle.bundleId)}
                        className="text-white/50 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(bundle.products || []).map((p, i) => (
                        <div
                          key={`${bundle.bundleId}-${p._id}-${i}`}
                          className="rounded-2xl p-2 text-center"
                          style={{ backgroundColor: p.accentColor || '#B91C1C' }}
                        >
                          <ProductThumbnail
                            src={p.imageUrl}
                            hasModel={Boolean(p.model3dUrl)}
                            alt={p.name}
                            className="h-14 mx-auto object-contain"
                          />
                          <p className="text-[10px] font-bold mt-1 line-clamp-1">{p.name}</p>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[#FACC15] font-bold">
                        Bundle Discount: -{formatPrice(disc)}
                      </span>
                      <span className="font-mono-tabular text-base font-extrabold">
                        {formatPrice(finalSum)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="lg:col-span-5 rounded-3xl bg-white border border-black/10 p-6 shadow-xs space-y-4">
              <h2 className="font-display text-3xl font-black uppercase">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-black/70">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular font-semibold">{formatPrice(totals.subtotal)}</span>
                </div>
                {totals.bundleDiscount > 0 && (
                  <div className="flex justify-between text-[#15803D] font-semibold">
                    <span>Bundle Savings</span>
                    <span className="font-mono-tabular">-{formatPrice(totals.bundleDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-black/70">
                  <span>Shipping</span>
                  <span className="font-mono-tabular font-semibold">
                    {totals.shippingFee === 0 ? 'FREE' : formatPrice(totals.shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-black/10 text-lg font-black">
                  <span>Total</span>
                  <span className="font-mono-tabular">{formatPrice(totals.totalAmount)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#141210] text-white py-3.5 text-xs font-extrabold uppercase tracking-wider hover:bg-[#B91C1C] transition"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
