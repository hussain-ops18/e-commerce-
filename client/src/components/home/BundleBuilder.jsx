import { Check, PackagePlus, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { ProductThumbnail } from '../common/ProductThumbnail';

export function BundleBuilder({ products, onQuickEdit }) {
  const { settings, formatPrice } = useSettings();
  const { addBundle } = useCart();
  const [selected, setSelected] = useState([]);

  if (!settings.bundleEnabled) return null;

  const bundleSize = Math.max(2, Number(settings.bundleSize || 3));
  const availableProducts = products.filter((p) => p.stock > 0);

  if (availableProducts.length === 0) return null;

  function addSlot(product) {
    if (selected.length >= bundleSize) return;
    const alreadyCount = selected.filter((p) => p._id === product._id).length;
    if (alreadyCount >= product.stock) return;
    setSelected((prev) => [...prev, product]);
  }

  function removeSlot(idx) {
    setSelected((prev) => prev.filter((_, i) => i !== idx));
  }

  const rawTotal = selected.reduce((acc, p) => acc + Number(p.price || 0), 0);
  const discount = Math.min(Number(settings.bundleDiscountAmount || 0), rawTotal);
  const finalTotal = Math.max(0, rawTotal - discount);
  const remaining = Math.max(0, bundleSize - selected.length);
  const isComplete = selected.length === bundleSize;

  async function handleAddBundle() {
    if (!isComplete) return;
    await addBundle(selected, true);
    setSelected([]);
  }

  return (
    <section id="bundle-builder" className="bg-[#F5F0E8] px-4 sm:px-8 py-8">
      <div className="mx-auto max-w-6xl rounded-[32px] bg-[#141210] text-white p-6 sm:p-10 shadow-2xl border border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Product Picker */}
          <div className="lg:col-span-6 space-y-5">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#FACC15]">
                  CUSTOM BUNDLE · SAVE {formatPrice(settings.bundleDiscountAmount)}
                </p>
                {onQuickEdit && (
                  <AdminEditPill
                    label="Edit Bundle"
                    onClick={() => onQuickEdit({ type: 'section', section: 'bundle' })}
                  />
                )}
              </div>
              <h2 className="font-display text-4xl sm:text-6xl font-black uppercase leading-[0.92]">
                {(settings.bundleTitle || `BUILD YOUR ${bundleSize} PACK`).replace(/\s*&\s*SAVE$/i, '')}{' '}
                <span className="text-[#FACC15]">&amp; SAVE</span>
              </h2>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {availableProducts.slice(0, 8).map((prod) => {
                const countInPack = selected.filter((p) => p._id === prod._id).length;
                const disabled = selected.length >= bundleSize || countInPack >= prod.stock;
                return (
                  <button
                    key={prod._id}
                    type="button"
                    onClick={() => addSlot(prod)}
                    disabled={disabled}
                    className="group relative rounded-2xl bg-white/5 hover:bg-white/12 border border-white/10 hover:border-[#FACC15]/60 p-2.5 text-left transition disabled:opacity-40 cursor-pointer"
                  >
                    {countInPack > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 h-5 min-w-5 rounded-full bg-[#FACC15] text-[#141210] px-1 text-[10px] font-black flex items-center justify-center">
                        {countInPack}
                      </span>
                    )}
                    <div
                      className="h-14 rounded-xl flex items-center justify-center p-1.5 mb-2"
                      style={{ backgroundColor: prod.accentColor || '#B91C1C' }}
                    >
                      <ProductThumbnail
                        src={prod.imageUrl}
                        hasModel={Boolean(prod.model3dUrl)}
                        alt={prod.name}
                        className="h-full object-contain group-hover:scale-110 transition-transform"
                      />
                    </div>
                    <p className="text-[11px] font-bold leading-tight line-clamp-1">{prod.name}</p>
                    <p className="font-mono-tabular text-[10px] text-white/60 mt-0.5">
                      {formatPrice(prod.price)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live Bundle Slots */}
          <div className="lg:col-span-6 rounded-3xl bg-white/[0.04] border border-white/10 p-5 sm:p-7">
            <div className="flex items-center justify-between mb-4">
              <span className="font-mono-tabular text-xs uppercase tracking-widest text-white/70">
                YOUR {bundleSize}-PACK TRAY
              </span>
              <span className="font-mono-tabular text-xs font-bold text-[#FACC15]">
                {selected.length} / {bundleSize} SELECTED
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              {Array.from({ length: bundleSize }).map((_, idx) => {
                const item = selected[idx];
                if (!item) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="h-32 sm:h-36 rounded-2xl border-2 border-dashed border-white/20 flex flex-col items-center justify-center text-white/35"
                    >
                      <PackagePlus className="h-5 w-5 mb-1" />
                      <span className="font-mono-tabular text-[10px] uppercase">Slot {idx + 1}</span>
                    </div>
                  );
                }
                return (
                  <div
                    key={`${item._id}-${idx}`}
                    style={{ backgroundColor: item.accentColor || '#B91C1C' }}
                    className="relative h-32 sm:h-36 rounded-2xl p-2.5 flex flex-col items-center justify-center shadow-lg"
                  >
                    <button
                      type="button"
                      onClick={() => removeSlot(idx)}
                      aria-label="Remove from bundle"
                      className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-black/50 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <ProductThumbnail
                      src={item.imageUrl}
                      hasModel={Boolean(item.model3dUrl)}
                      alt={item.name}
                      className="h-16 sm:h-20 object-contain drop-shadow"
                    />
                    <span className="mt-1.5 text-[10px] font-bold uppercase text-center line-clamp-1">
                      {item.name}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleAddBundle}
              disabled={!isComplete}
              className={`w-full rounded-full py-3.5 px-6 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
                isComplete
                  ? 'bg-[#FACC15] text-[#141210] hover:bg-white shadow-xl'
                  : 'bg-white/10 text-white/60 cursor-not-allowed'
              }`}
            >
              {isComplete ? (
                <>
                  <Check className="h-4 w-4" />
                  Add {bundleSize}-Pack to Bag · {formatPrice(finalTotal)}
                  {discount > 0 && (
                    <span className="line-through opacity-55 ml-1">{formatPrice(rawTotal)}</span>
                  )}
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  Pick {remaining} more to unlock {formatPrice(settings.bundleDiscountAmount)} off
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
