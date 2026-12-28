import { inferColorHex } from '../../utils/variants';

/**
 * Displays interactive Size Chart and Color variant pills with per-option quantity
 * for both the Crystal Glass Card (`variant="glass"`) and Product Detail Page (`variant="light"`).
 */
export function ProductVariantSelectors({
  sizes = [],
  colors = [],
  selectedSize = '',
  selectedColor = '',
  onSelectSize,
  onSelectColor,
  variant = 'glass',
}) {
  const hasSizes = Array.isArray(sizes) && sizes.length > 0;
  const hasColors = Array.isArray(colors) && colors.length > 0;
  if (!hasSizes && !hasColors) return null;

  const isGlass = variant === 'glass';
  const labelClass = isGlass
    ? 'text-[10px] font-bold uppercase tracking-[0.16em] text-white/75'
    : 'text-[11px] font-bold uppercase tracking-wider text-black/60';
  const selectedHintClass = isGlass
    ? 'text-[10px] font-mono-tabular text-[#FACC15]'
    : 'text-[11px] font-mono-tabular font-bold text-[#15803D]';

  const currentSizeObj = sizes.find(
    (s) => (s.label || '').toLowerCase() === String(selectedSize).toLowerCase()
  );
  const currentColorObj = colors.find(
    (c) => (c.name || '').toLowerCase() === String(selectedColor).toLowerCase()
  );

  return (
    <div className="space-y-3">
      {hasSizes && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className={labelClass}>Size Chart</span>
            {currentSizeObj && (
              <span className={selectedHintClass}>
                {currentSizeObj.label} · {currentSizeObj.quantity} qt
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const active =
                (s.label || '').toLowerCase() === String(selectedSize).toLowerCase();
              const soldOut = Number(s.quantity) <= 0;
              return (
                <button
                  key={s.label}
                  type="button"
                  disabled={soldOut}
                  onClick={() => onSelectSize?.(s.label)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider border transition ${
                    soldOut
                      ? isGlass
                        ? 'bg-white/5 border-white/10 text-white/30 line-through cursor-not-allowed'
                        : 'bg-black/5 border-black/10 text-black/30 line-through cursor-not-allowed'
                      : active
                        ? isGlass
                          ? 'bg-[#FACC15] text-[#141210] border-[#FACC15] shadow-md cursor-pointer'
                          : 'bg-[#141210] text-white border-[#141210] shadow-sm cursor-pointer'
                        : isGlass
                          ? 'bg-white/12 text-white border-white/25 hover:bg-white/22 cursor-pointer'
                          : 'bg-white text-[#141210] border-black/15 hover:border-black cursor-pointer'
                  }`}
                >
                  <span>{s.label}</span>
                  <span
                    className={`font-mono-tabular text-[10px] ${
                      active
                        ? isGlass
                          ? 'text-[#141210]/75'
                          : 'text-[#FACC15]'
                        : isGlass
                          ? 'text-white/65'
                          : 'text-black/55'
                    }`}
                  >
                    ({s.quantity} qt)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasColors && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className={labelClass}>Color Options</span>
            {currentColorObj && (
              <span className={selectedHintClass}>
                {currentColorObj.name} · {currentColorObj.quantity} qt
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => {
              const active =
                (c.name || '').toLowerCase() === String(selectedColor).toLowerCase();
              const soldOut = Number(c.quantity) <= 0;
              const swatchHex = c.hex || inferColorHex(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  disabled={soldOut}
                  onClick={() => onSelectColor?.(c.name)}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider border transition ${
                    soldOut
                      ? isGlass
                        ? 'bg-white/5 border-white/10 text-white/30 line-through cursor-not-allowed'
                        : 'bg-black/5 border-black/10 text-black/30 line-through cursor-not-allowed'
                      : active
                        ? isGlass
                          ? 'bg-white text-[#141210] border-white shadow-md cursor-pointer'
                          : 'bg-[#141210] text-white border-[#141210] shadow-sm cursor-pointer'
                        : isGlass
                          ? 'bg-white/12 text-white border-white/25 hover:bg-white/22 cursor-pointer'
                          : 'bg-white text-[#141210] border-black/15 hover:border-black cursor-pointer'
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full border ${
                      isGlass && !active ? 'border-white/50' : 'border-black/25'
                    }`}
                    style={{ backgroundColor: swatchHex }}
                  />
                  <span>{c.name}</span>
                  <span
                    className={`font-mono-tabular text-[10px] ${
                      active
                        ? isGlass
                          ? 'text-[#141210]/70'
                          : 'text-[#FACC15]'
                        : isGlass
                          ? 'text-white/65'
                          : 'text-black/55'
                    }`}
                  >
                    ({c.quantity} qt)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
