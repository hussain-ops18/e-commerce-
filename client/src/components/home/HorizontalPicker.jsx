import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DStage } from '../common/Product3DStage';
import { ProductThumbnail } from '../common/ProductThumbnail';

export function HorizontalPicker({ products, onQuickEdit, onInspectProduct }) {
  const { settings, formatPrice } = useSettings();
  const { addItem } = useCart();
  const navigate = useNavigate();

  if (!products.length) return null;

  return (
    <section className="bg-[#EFECE6] text-[#141210] py-20 overflow-hidden">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 mb-8 flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-black/55">
              QUICK COMPARE
            </p>
            {onQuickEdit && (
              <AdminEditPill
                label="Edit Section"
                onClick={() => onQuickEdit({ type: 'section', section: 'carousel' })}
              />
            )}
          </div>
          <h2 className="font-display text-5xl sm:text-7xl font-black uppercase leading-[0.9]">
            {settings.carouselHeading || 'PICK YOUR FAVORITE'}
          </h2>
        </div>
        <span className="hidden sm:inline-block font-mono-tabular text-[11px] uppercase tracking-widest text-black/55">
          Scroll sideways →
        </span>
      </div>

      {/* Horizontal 3D Scroll Row */}
      <div className="flex gap-6 overflow-x-auto px-6 sm:px-12 pb-8 snap-x snap-mandatory">
        {products.map((prod) => (
          <div
            key={prod._id}
            className="snap-center shrink-0 w-52 sm:w-60 group flex flex-col items-center text-center"
          >
            <Product3DStage maxTilt={14} elevateZ={28} className="w-full h-56">
              <button
                type="button"
                onClick={() =>
                  onInspectProduct ? onInspectProduct(prod) : navigate(`/products/${prod._id}`)
                }
                className="relative h-56 w-full rounded-3xl bg-white/80 border border-black/10 p-6 flex items-center justify-center shadow-sm group-hover:shadow-xl transition-all duration-300 cursor-pointer"
              >
                <ProductThumbnail
                  src={prod.imageUrl}
                  hasModel={Boolean(prod.model3dUrl)}
                  alt={prod.name}
                  badgeClassName="text-[#141210]"
                  className="max-h-full max-w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.28)]"
                />
              </button>
            </Product3DStage>

            <button
              type="button"
              onClick={() =>
                onInspectProduct ? onInspectProduct(prod) : navigate(`/products/${prod._id}`)
              }
              className="mt-4 font-display text-2xl font-black uppercase leading-none hover:text-[#B91C1C] transition cursor-pointer"
            >
              {prod.name}
            </button>
            <p className="font-mono-tabular text-xs text-black/60 mt-1">{formatPrice(prod.price)}</p>

            <button
              type="button"
              onClick={() => addItem(prod, 1)}
              disabled={prod.stock <= 0}
              className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#141210] text-white hover:bg-[#B91C1C] disabled:opacity-40 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              {prod.stock > 0 ? 'Add' : 'Sold Out'}
            </button>
          </div>
        ))}
      </div>

      {/* Ruler Tick-Mark Track */}
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="h-4 w-full ruler-ticks border-t border-black/20" />
      </div>
    </section>
  );
}
