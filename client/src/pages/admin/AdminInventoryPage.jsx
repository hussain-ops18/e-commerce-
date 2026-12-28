import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Download,
  IndianRupee,
  Minus,
  PackageX,
  Plus,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuroraCard, AuroraSkeletonLayout } from '../../components/admin/AdminAuroraUi';
import { ProductThumbnail } from '../../components/common/ProductThumbnail';
import { useSettings } from '../../context/SettingsContext';
import { productsApi } from '../../services/api';

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function AdminInventoryPage() {
  const { formatPrice } = useSettings();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState('');
  const [savedBanner, setSavedBanner] = useState('');
  const [error, setError] = useState('');

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const data = await productsApi.list({ includeInactive: 'true', limit: 200 });
      const list = data.products || [];
      setProducts(list);
      const map = {};
      for (const p of list) {
        map[p._id] = {
          stock: p.stock ?? 0,
          lowStockThreshold: p.lowStockThreshold ?? 5,
          sizes: Array.isArray(p.sizes) ? p.sizes.map((s) => ({ ...s })) : [],
          colors: Array.isArray(p.colors) ? p.colors.map((c) => ({ ...c })) : [],
        };
      }
      setDrafts(map);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const metrics = useMemo(() => {
    let totalUnits = 0;
    let retailValue = 0;
    let costValue = 0;
    let lowCount = 0;
    let outCount = 0;
    let healthyCount = 0;
    const catMap = new Map();

    for (const p of products) {
      const st = Number(p.stock || 0);
      const thresh = Number(p.lowStockThreshold ?? 5);
      const unitCost =
        p.basePrice !== null && p.basePrice !== undefined
          ? Number(p.basePrice)
          : Number(p.price || 0) * 0.7;

      totalUnits += st;
      retailValue += st * Number(p.price || 0);
      costValue += st * unitCost;

      if (st <= 0) outCount += 1;
      else if (st <= thresh) lowCount += 1;
      else healthyCount += 1;

      const cat = p.category || 'Uncategorized';
      const prev = catMap.get(cat) || { category: cat, units: 0, value: 0, skus: 0 };
      prev.units += st;
      prev.value += st * Number(p.price || 0);
      prev.skus += 1;
      catMap.set(cat, prev);
    }

    const categories = [...catMap.values()].sort((a, b) => b.units - a.units);
    return {
      totalSkus: products.length,
      totalUnits,
      retailValue,
      costValue,
      lowCount,
      outCount,
      healthyCount,
      categories,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const st = Number(p.stock || 0);
      const thresh = Number(p.lowStockThreshold ?? 5);
      if (statusFilter === 'Healthy' && st <= thresh) return false;
      if (statusFilter === 'Low Stock' && (st <= 0 || st > thresh)) return false;
      if (statusFilter === 'Out of Stock' && st > 0) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.sizes?.some((s) => s.label?.toLowerCase().includes(q)) ||
        p.colors?.some((c) => c.name?.toLowerCase().includes(q))
      );
    });
  }, [products, statusFilter, categoryFilter, search]);

  function updateDraftField(id, field, val) {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: val },
    }));
  }

  function updateVariantQty(id, key, idx, qty) {
    setDrafts((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      const list = (cur[key] || []).map((row, i) =>
        i === idx ? { ...row, quantity: Math.max(0, Number(qty) || 0) } : row
      );
      const sizeSum = (key === 'sizes' ? list : cur.sizes || []).reduce(
        (a, s) => a + Number(s.quantity || 0),
        0
      );
      const colorSum = (key === 'colors' ? list : cur.colors || []).reduce(
        (a, c) => a + Number(c.quantity || 0),
        0
      );
      const nextStock = Math.max(sizeSum, colorSum);
      return {
        ...prev,
        [id]: {
          ...cur,
          [key]: list,
          stock: nextStock > 0 ? nextStock : cur.stock,
        },
      };
    });
  }

  function isDirty(prod) {
    const d = drafts[prod._id];
    if (!d) return false;
    return (
      JSON.stringify({
        stock: Number(d.stock),
        lowStockThreshold: Number(d.lowStockThreshold),
        sizes: d.sizes,
        colors: d.colors,
      }) !==
      JSON.stringify({
        stock: Number(prod.stock ?? 0),
        lowStockThreshold: Number(prod.lowStockThreshold ?? 5),
        sizes: (prod.sizes || []).map((s) => ({ ...s })),
        colors: (prod.colors || []).map((c) => ({ ...c })),
      })
    );
  }

  async function handleSaveStock(prod) {
    const d = drafts[prod._id];
    if (!d) return;
    setSavingId(prod._id);
    setError('');
    try {
      await productsApi.updateStock(prod._id, {
        stock: Number(d.stock),
        lowStockThreshold: Number(d.lowStockThreshold),
        sizes: d.sizes,
        colors: d.colors,
      });
      setSavedBanner(`Updated inventory for ${prod.name}`);
      await loadInventory();
      setTimeout(() => setSavedBanner(''), 2500);
    } catch (err) {
      setError(err.message || 'Could not update inventory.');
    } finally {
      setSavingId('');
    }
  }

  function handleExportCsv() {
    const headers = [
      'Product Name',
      'Category',
      'Unit Price',
      'Stock Units',
      'Low Stock Alert',
      'Retail Value',
      'Sizes Breakdown',
      'Colors Breakdown',
      'Health Status',
    ];
    const rows = filtered.map((p) => {
      const st = Number(p.stock || 0);
      const thresh = Number(p.lowStockThreshold ?? 5);
      const status = st <= 0 ? 'Out of Stock' : st <= thresh ? 'Low Stock' : 'Healthy';
      return [
        p.name,
        p.category,
        p.price,
        st,
        thresh,
        st * Number(p.price || 0),
        (p.sizes || []).map((s) => `${s.label}:${s.quantity}`).join(' | '),
        (p.colors || []).map((c) => `${c.name}:${c.quantity}`).join(' | '),
        status,
      ]
        .map(csvEscape)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const maxCatUnits = Math.max(1, ...metrics.categories.map((c) => c.units));

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Inventory Console
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Warehouse valuation, stock thresholds &amp; inline Size/Color restocking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadInventory}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 font-bold text-white shadow-lg shadow-indigo-500/20 cursor-pointer disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {loading && products.length === 0 ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <AuroraCard glow="cyan" padding="p-4">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="font-bold uppercase text-[10px]">Retail Valuation</span>
                <IndianRupee className="h-4 w-4 text-cyan-300" />
              </div>
              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-white">
                {formatPrice(metrics.retailValue)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Est. Cost: {formatPrice(Math.round(metrics.costValue))}
              </p>
            </AuroraCard>

            <AuroraCard glow="indigo" padding="p-4">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="font-bold uppercase text-[10px]">Total Units</span>
                <Boxes className="h-4 w-4 text-indigo-300" />
              </div>
              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-white">
                {metrics.totalUnits}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Across {metrics.totalSkus} SKUs</p>
            </AuroraCard>

            <AuroraCard glow="emerald" padding="p-4">
              <div className="flex items-center justify-between text-emerald-300 mb-2">
                <span className="font-bold uppercase text-[10px]">Healthy SKUs</span>
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-emerald-300">
                {metrics.healthyCount}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Above alert threshold</p>
            </AuroraCard>

            <AuroraCard glow="violet" padding="p-4">
              <div className="flex items-center justify-between text-amber-300 mb-2">
                <span className="font-bold uppercase text-[10px]">Low Stock</span>
                <AlertTriangle className="h-4 w-4" />
              </div>
              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-amber-300">
                {metrics.lowCount}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Restock soon</p>
            </AuroraCard>

            <AuroraCard glow="rose" padding="p-4">
              <div className="flex items-center justify-between text-rose-300 mb-2">
                <span className="font-bold uppercase text-[10px]">Out of Stock</span>
                <PackageX className="h-4 w-4" />
              </div>
              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-rose-300">
                {metrics.outCount}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Zero units left</p>
            </AuroraCard>
          </div>

          {/* Category Stock Distribution */}
          {metrics.categories.length > 0 && (
            <AuroraCard glow="indigo">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  Stock Distribution by Category
                </h2>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="text-emerald-300">● Healthy ({metrics.healthyCount})</span>
                  <span className="text-amber-300">● Low ({metrics.lowCount})</span>
                  <span className="text-rose-300">● Out ({metrics.outCount})</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {metrics.categories.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-200">
                      <span>
                        {cat.category}{' '}
                        <span className="text-slate-400 font-normal">({cat.skus} SKUs)</span>
                      </span>
                      <span className="font-mono-tabular text-white">
                        {cat.units} · {formatPrice(cat.value)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 transition-all duration-500"
                        style={{
                          width: `${Math.max(5, Math.round((cat.units / maxCatUnits) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </AuroraCard>
          )}
        </>
      )}

      {savedBanner && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2.5 font-bold text-emerald-200">
          {savedBanner}
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-4 py-2.5 font-bold text-rose-200">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Healthy', 'Low Stock', 'Out of Stock'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                statusFilter === tab
                  ? 'bg-indigo-500 text-white'
                  : 'bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-white/[0.1] bg-[#0B101E] px-3.5 py-2 font-bold text-white"
          >
            <option value="All">All Categories</option>
            {metrics.categories.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category}
              </option>
            ))}
          </select>

          <div className="relative min-w-[210px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, size, color..."
              className="w-full rounded-xl border border-white/[0.1] bg-[#0B101E] pl-9 pr-4 py-2 text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Inline Stock Table */}
      <AuroraCard padding="p-0" glow="none">
        {filtered.length === 0 && !loading ? (
          <p className="p-10 text-center text-slate-400">No inventory items match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-white/[0.03] border-b border-white/[0.08] font-mono-tabular text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">SKU / Product</th>
                  <th className="px-4 py-3.5">Health</th>
                  <th className="px-4 py-3.5">Inline Stock &amp; Threshold</th>
                  <th className="px-4 py-3.5">Size / Color Qty</th>
                  <th className="px-4 py-3.5">Valuation</th>
                  <th className="px-5 py-3.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((prod) => {
                  const d = drafts[prod._id] || {
                    stock: prod.stock,
                    lowStockThreshold: prod.lowStockThreshold ?? 5,
                    sizes: prod.sizes || [],
                    colors: prod.colors || [],
                  };
                  const st = Number(d.stock || 0);
                  const thresh = Number(d.lowStockThreshold ?? 5);
                  const barPct = Math.min(100, Math.round((st / Math.max(thresh * 3, 15)) * 100));
                  const dirty = isDirty(prod);

                  return (
                    <tr key={prod._id} className="align-top hover:bg-white/[0.025]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-11 w-11 shrink-0 rounded-xl p-1.5 flex items-center justify-center"
                            style={{ backgroundColor: prod.accentColor || '#B91C1C' }}
                          >
                            <ProductThumbnail
                              src={prod.imageUrl}
                              hasModel={Boolean(prod.model3dUrl)}
                              alt={prod.name}
                              className="h-full object-contain"
                            />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-white">{prod.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {prod.category} · {formatPrice(prod.price)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 min-w-[130px]">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            st <= 0
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                              : st <= thresh
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          }`}
                        >
                          {st <= 0 ? 'Out of Stock' : st <= thresh ? 'Low Stock' : 'Healthy'}
                        </span>
                        <div className="mt-2 h-1.5 w-24 rounded-full bg-white/[0.08] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              st <= 0
                                ? 'bg-rose-500'
                                : st <= thresh
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                            }`}
                            style={{ width: `${Math.max(st > 0 ? 8 : 0, barPct)}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateDraftField(prod._id, 'stock', Math.max(0, st - 1))}
                            className="h-7 w-7 rounded-lg border border-white/[0.14] bg-white/[0.05] text-white flex items-center justify-center hover:bg-indigo-500 cursor-pointer"
                            aria-label="Decrease stock"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={d.stock}
                            onChange={(e) => updateDraftField(prod._id, 'stock', e.target.value)}
                            className="w-16 rounded-lg border border-white/[0.14] bg-[#0B101E] px-2 py-1 text-center font-mono-tabular font-bold text-white"
                          />
                          <button
                            type="button"
                            onClick={() => updateDraftField(prod._id, 'stock', st + 1)}
                            className="h-7 w-7 rounded-lg border border-white/[0.14] bg-white/[0.05] text-white flex items-center justify-center hover:bg-indigo-500 cursor-pointer"
                            aria-label="Increase stock"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-slate-400">
                          <span>Alert ≤</span>
                          <input
                            type="number"
                            min="0"
                            value={d.lowStockThreshold}
                            onChange={(e) =>
                              updateDraftField(prod._id, 'lowStockThreshold', e.target.value)
                            }
                            className="w-12 rounded border border-white/[0.14] bg-[#0B101E] px-1.5 py-0.5 font-mono-tabular text-white"
                          />
                        </div>
                      </td>

                      <td className="px-4 py-4 space-y-1.5 min-w-[200px]">
                        {d.sizes?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {d.sizes.map((s, idx) => (
                              <label
                                key={s.label}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/[0.08] px-2 py-1 text-[10px] font-bold text-slate-200"
                              >
                                <span className="uppercase">{s.label}</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={s.quantity}
                                  onChange={(e) =>
                                    updateVariantQty(prod._id, 'sizes', idx, e.target.value)
                                  }
                                  className="w-11 rounded border border-white/[0.14] bg-[#0B101E] px-1 py-0.5 font-mono-tabular text-center text-white"
                                />
                              </label>
                            ))}
                          </div>
                        )}

                        {d.colors?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {d.colors.map((c, idx) => (
                              <label
                                key={c.name}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/[0.08] px-2 py-1 text-[10px] font-bold text-slate-200"
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-white/30"
                                  style={{ backgroundColor: c.hex || '#6B7280' }}
                                />
                                <span>{c.name}</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={c.quantity}
                                  onChange={(e) =>
                                    updateVariantQty(prod._id, 'colors', idx, e.target.value)
                                  }
                                  className="w-11 rounded border border-white/[0.14] bg-[#0B101E] px-1 py-0.5 font-mono-tabular text-center text-white"
                                />
                              </label>
                            ))}
                          </div>
                        )}

                        {!d.sizes?.length && !d.colors?.length && (
                          <span className="text-[11px] text-slate-500">No variants</span>
                        )}
                      </td>

                      <td className="px-4 py-4 font-mono-tabular font-bold text-white">
                        {formatPrice(st * Number(prod.price || 0))}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          disabled={!dirty || savingId === prod._id}
                          onClick={() => handleSaveStock(prod)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[11px] font-bold uppercase transition ${
                            dirty
                              ? 'bg-emerald-500 text-white hover:bg-emerald-400 cursor-pointer'
                              : 'bg-white/[0.05] text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Save className="h-3 w-3" />
                          {savingId === prod._id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AuroraCard>
    </div>
  );
}
