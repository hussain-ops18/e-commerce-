import { Plus, Trash2 } from 'lucide-react';
import {
  COLOR_SWATCH_PRESETS,
  inferColorHex,
  PRESET_SIZE_LABELS,
} from '../../utils/variants';

/**
 * Shared Admin Size Chart (label + qty) and Color Options (name + swatch + qty) builder.
 */
export function ProductVariantsEditor({
  sizes = [],
  colors = [],
  onChangeSizes,
  onChangeColors,
  onSyncTotalStock,
  theme = 'light',
}) {
  const isDark = theme === 'dark';
  const outerCard = isDark
    ? 'rounded-2xl bg-white/[0.04] border border-white/[0.1] p-4 space-y-4'
    : 'rounded-2xl bg-white border border-black/10 p-4 space-y-4';
  const subBox = isDark
    ? 'rounded-xl bg-[#070B16] border border-white/[0.08] p-3 space-y-2.5'
    : 'rounded-xl bg-[#F5F0E8] p-3 space-y-2.5';
  const titleText = isDark ? 'text-slate-200' : 'text-black/65';
  const subTitleText = isDark ? 'text-slate-300' : 'text-black/75';
  const mutedText = isDark ? 'text-slate-400' : 'text-black/50';
  const rowInput = isDark
    ? 'rounded-lg border border-white/[0.14] bg-[#0B101E] text-white px-2.5 py-1.5 text-xs'
    : 'rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs';
  const sizeList = Array.isArray(sizes) ? sizes : [];
  const colorList = Array.isArray(colors) ? colors : [];

  const totalSizeQty = sizeList.reduce((acc, s) => acc + Math.max(0, Number(s?.quantity) || 0), 0);
  const totalColorQty = colorList.reduce((acc, c) => acc + Math.max(0, Number(c?.quantity) || 0), 0);

  function addSizeRow(label = '', qty = 5) {
    const clean = label.trim();
    if (clean && sizeList.some((s) => s.label?.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    onChangeSizes([...sizeList, { label: clean, quantity: qty }]);
  }

  function updateSizeRow(idx, field, val) {
    onChangeSizes(
      sizeList.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  }

  function removeSizeRow(idx) {
    onChangeSizes(sizeList.filter((_, i) => i !== idx));
  }

  function addColorRow(name = '', hex = '', qty = 2) {
    const clean = name.trim();
    if (clean && colorList.some((c) => c.name?.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    onChangeColors([
      ...colorList,
      { name: clean, hex: hex || inferColorHex(clean), quantity: qty },
    ]);
  }

  function updateColorRow(idx, field, val) {
    onChangeColors(
      colorList.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: val };
        if (field === 'name' && (!row.hex || row.hex === inferColorHex(row.name))) {
          next.hex = inferColorHex(val);
        }
        return next;
      })
    );
  }

  function removeColorRow(idx) {
    onChangeColors(colorList.filter((_, i) => i !== idx));
  }

  return (
    <div className={outerCard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={`font-bold uppercase tracking-wider ${titleText}`}>
            Size Chart &amp; Color Variants (Optional Per-Option Qty)
          </p>
          <p className={`text-[11px] ${mutedText}`}>
            Set available quantity per size (e.g. XL: 5, L: 5) and per color (e.g. Red: 2, Blue: 1).
          </p>
        </div>

        {onSyncTotalStock && (sizeList.length > 0 || colorList.length > 0) && (
          <button
            type="button"
            onClick={() => onSyncTotalStock(Math.max(totalSizeQty, totalColorQty))}
            className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
              isDark
                ? 'bg-indigo-500/25 border border-indigo-400/35 text-indigo-100 hover:bg-indigo-500'
                : 'bg-[#F5F0E8] hover:bg-[#FACC15] text-[#141210] border border-black/10'
            }`}
          >
            Sync Stock ({Math.max(totalSizeQty, totalColorQty)} qt)
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Size Chart */}
        <div className={subBox}>
          <div className="flex items-center justify-between gap-2">
            <span className={`font-bold uppercase text-[11px] ${subTitleText}`}>
              Size Chart ({totalSizeQty} qt)
            </span>
            <button
              type="button"
              onClick={() => addSizeRow('', 5)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                isDark
                  ? 'bg-indigo-500 text-white hover:bg-indigo-400'
                  : 'bg-[#141210] text-white hover:bg-[#B91C1C]'
              }`}
            >
              <Plus className="h-3 w-3" />
              Add Size
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {PRESET_SIZE_LABELS.map((sz) => {
              const active = sizeList.some((r) => r.label?.toLowerCase() === sz.toLowerCase());
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => addSizeRow(sz, 5)}
                  disabled={active}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase border transition ${
                    active
                      ? isDark
                        ? 'bg-white/10 text-slate-500 border-transparent cursor-default'
                        : 'bg-black/10 text-black/40 border-transparent cursor-default'
                      : isDark
                        ? 'bg-white/[0.06] text-slate-200 border-white/15 hover:bg-indigo-500 hover:text-white cursor-pointer'
                        : 'bg-white text-black border-black/15 hover:bg-[#141210] hover:text-white cursor-pointer'
                  }`}
                >
                  +{sz}
                </button>
              );
            })}
          </div>

          {sizeList.length > 0 && (
            <div className="space-y-1.5">
              {sizeList.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    value={row.label}
                    onChange={(e) => updateSizeRow(idx, 'label', e.target.value)}
                    placeholder="Size (e.g. XL)"
                    className={`flex-1 min-w-0 font-bold uppercase ${rowInput}`}
                  />
                  <input
                    type="number"
                    min="0"
                    value={row.quantity}
                    onChange={(e) => updateSizeRow(idx, 'quantity', e.target.value)}
                    placeholder="Qty"
                    aria-label="Size quantity"
                    className={`w-20 font-mono-tabular font-bold ${rowInput}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeSizeRow(idx)}
                    aria-label="Remove size"
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Color Chart */}
        <div className={subBox}>
          <div className="flex items-center justify-between gap-2">
            <span className={`font-bold uppercase text-[11px] ${subTitleText}`}>
              Colors ({totalColorQty} qt)
            </span>
            <button
              type="button"
              onClick={() => addColorRow('', '#DC2626', 2)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                isDark
                  ? 'bg-indigo-500 text-white hover:bg-indigo-400'
                  : 'bg-[#141210] text-white hover:bg-[#B91C1C]'
              }`}
            >
              <Plus className="h-3 w-3" />
              Add Color
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {COLOR_SWATCH_PRESETS.map((c) => {
              const active = colorList.some((r) => r.name?.toLowerCase() === c.name.toLowerCase());
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => addColorRow(c.name, c.hex, 2)}
                  disabled={active}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border transition ${
                    active
                      ? isDark
                        ? 'bg-white/10 text-slate-500 border-transparent cursor-default'
                        : 'bg-black/10 text-black/40 border-transparent cursor-default'
                      : isDark
                        ? 'bg-white/[0.06] text-slate-200 border-white/15 hover:bg-indigo-500 hover:text-white cursor-pointer'
                        : 'bg-white text-black border-black/15 hover:bg-[#141210] hover:text-white cursor-pointer'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name}
                </button>
              );
            })}
          </div>

          {colorList.length > 0 && (
            <div className="space-y-1.5">
              {colorList.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={row.hex || inferColorHex(row.name)}
                    onChange={(e) => updateColorRow(idx, 'hex', e.target.value)}
                    aria-label="Color swatch"
                    className="h-8 w-8 shrink-0 rounded-lg border border-black/15 bg-transparent p-0.5 cursor-pointer"
                  />
                  <input
                    value={row.name}
                    onChange={(e) => updateColorRow(idx, 'name', e.target.value)}
                    placeholder="Color (e.g. Red)"
                    className={`flex-1 min-w-0 font-bold ${rowInput}`}
                  />
                  <input
                    type="number"
                    min="0"
                    value={row.quantity}
                    onChange={(e) => updateColorRow(idx, 'quantity', e.target.value)}
                    placeholder="Qty"
                    aria-label="Color quantity"
                    className={`w-20 font-mono-tabular font-bold ${rowInput}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeColorRow(idx)}
                    aria-label="Remove color"
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
