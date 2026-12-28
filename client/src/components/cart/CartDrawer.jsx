import { ArrowRight, Minus, Package, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { getCartLineKey, getVariantStock } from '../../utils/variants';
import { ProductThumbnail } from '../common/ProductThumbnail';

export function CartDrawer() {
  const { items, bundles, totals, drawerOpen, setDrawerOpen, updateItemQty, removeItem, removeBundle } =
    useCart();
  const { settings, formatPrice } = useSettings();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const threshold = Number(settings.freeShippingThreshold || 0);
  const progressPct =
    threshold > 0 ? Math.min(100, Math.round((totals.discountedSubtotal / threshold) * 100)) : 100;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
        onClick={() => setDrawerOpen(false)}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#F5F0E8] text-[#141210] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/10 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="font-display text-2xl font-black uppercase tracking-tight">
              Your Bag ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close bag"
            className="rounded-full bg-black/5 hover:bg-black/10 p-2 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        {threshold > 0 && (
          <div className="border-b border-black/10 bg-white/70 px-6 py-3">
            <p className="text-xs font-semibold text-[#141210]/80 mb-1.5">
              {totals.freeShippingRemaining > 0
                ? `Add ${formatPrice(totals.freeShippingRemaining)} more for FREE shipping`
                : 'You unlocked FREE shipping!'}
            </p>
            <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[#15803D] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Line Items & Bundles */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 && bundles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-14 w-14 rounded-full bg-black/5 flex items-center justify-center mb-3">
                <ShoppingBag className="h-6 w-6 text-black/40" />
              </div>
              <p className="font-display text-2xl font-black uppercase">Your bag is empty</p>
              <p className="text-xs text-black/60 mt-1 max-w-xs">
                Pick items from the catalog or build a custom pack to save instantly.
              </p>
            </div>
          ) : (
            <>
              {items.map((entry) => {
                const prod = entry.product;
                if (!prod) return null;
                const lineKey = getCartLineKey(entry);
                const maxStock = getVariantStock(prod, entry.selectedSize, entry.selectedColor);
                return (
                  <div
                    key={lineKey}
                    className="flex gap-3.5 rounded-2xl bg-white p-3.5 border border-black/10 shadow-xs"
                  >
                    <div
                      className="h-20 w-20 shrink-0 rounded-xl flex items-center justify-center p-2"
                      style={{ backgroundColor: prod.accentColor || '#B91C1C' }}
                    >
                      <ProductThumbnail
                        src={prod.imageUrl}
                        hasModel={Boolean(prod.model3dUrl)}
                        alt={prod.name}
                        className="h-full w-full object-contain drop-shadow"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/products/${prod._id}`}
                            onClick={() => setDrawerOpen(false)}
                            className="font-bold text-sm leading-tight hover:underline line-clamp-1"
                          >
                            {prod.name}
                          </Link>
                          <p className="text-xs text-black/55 mt-0.5">{prod.category}</p>
                          {(entry.selectedSize || entry.selectedColor) && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {entry.selectedSize && (
                                <span className="rounded-md bg-[#F5F0E8] px-1.5 py-0.5 text-[10px] font-bold uppercase text-black/75">
                                  Size: {entry.selectedSize}
                                </span>
                              )}
                              {entry.selectedColor && (
                                <span className="rounded-md bg-[#F5F0E8] px-1.5 py-0.5 text-[10px] font-bold text-black/75">
                                  Color: {entry.selectedColor}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(lineKey)}
                          className="text-black/40 hover:text-[#B91C1C] p-1 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center rounded-full border border-black/15 bg-[#F5F0E8] px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateItemQty(lineKey, entry.quantity - 1)}
                            className="p-1 hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono-tabular px-2 text-xs font-bold">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateItemQty(lineKey, entry.quantity + 1)}
                            disabled={entry.quantity >= maxStock}
                            className="p-1 hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <span className="font-mono-tabular text-sm font-bold">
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
                    className="rounded-2xl bg-[#141210] text-white p-4 border border-white/10"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#FACC15]" />
                        <span className="font-display text-base font-black uppercase tracking-wide">
                          Custom {bundle.products?.length || 3}-Pack #{idx + 1}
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

                    <div className="flex items-center gap-2 mb-3">
                      {(bundle.products || []).map((p, i) => (
                        <div
                          key={`${bundle.bundleId}-${p._id}-${i}`}
                          className="h-12 w-12 rounded-xl p-1.5 flex items-center justify-center"
                          style={{ backgroundColor: p.accentColor || '#B91C1C' }}
                          title={p.name}
                        >
                          <ProductThumbnail
                            src={p.imageUrl}
                            hasModel={Boolean(p.model3dUrl)}
                            alt={p.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#FACC15] font-bold">
                        Saved {formatPrice(disc)}
                      </span>
                      <div className="font-mono-tabular flex items-center gap-2">
                        {disc > 0 && (
                          <span className="line-through text-white/40">{formatPrice(rawSum)}</span>
                        )}
                        <span className="font-bold text-sm">{formatPrice(finalSum)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer Totals */}
        {(items.length > 0 || bundles.length > 0) && (
          <div className="border-t border-black/10 bg-white px-6 py-5 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-black/65">
                <span>Subtotal</span>
                <span className="font-mono-tabular font-semibold">{formatPrice(totals.subtotal)}</span>
              </div>
              {totals.bundleDiscount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Bundle Savings</span>
                  <span className="font-mono-tabular">-{formatPrice(totals.bundleDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-black/65">
                <span>Shipping</span>
                <span className="font-mono-tabular font-semibold">
                  {totals.shippingFee === 0 ? 'FREE' : formatPrice(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-black/10 text-base font-extrabold">
                <span>Total</span>
                <span className="font-mono-tabular">{formatPrice(totals.totalAmount)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/cart');
                }}
                className="rounded-full border border-black/20 py-3 text-xs font-bold uppercase tracking-wider hover:bg-black/5 transition cursor-pointer"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/checkout');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#141210] text-white py-3 text-xs font-bold uppercase tracking-wider hover:bg-[#B91C1C] transition cursor-pointer"
              >
                Checkout
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
