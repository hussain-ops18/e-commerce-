import {
  Box,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuroraCard, AuroraSkeletonLayout } from '../../components/admin/AdminAuroraUi';
import { ProductVariantsEditor } from '../../components/admin/ProductVariantsEditor';
import { Product3DViewer } from '../../components/common/Product3DViewer';
import { ProductThumbnail } from '../../components/common/ProductThumbnail';
import { useSettings } from '../../context/SettingsContext';
import { adminApi, productsApi, resolveMediaUrl } from '../../services/api';
import { removeImageBackground } from '../../utils/removeImageBackground';
import { normalizeVariantsPayload } from '../../utils/variants';

const COLOR_PRESETS = [
  { name: 'Crimson', hex: '#B91C1C' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Forest', hex: '#15803D' },
  { name: 'Cobalt', hex: '#1D4ED8' },
  { name: 'Plum', hex: '#6D28D9' },
  { name: 'Coral', hex: '#EA580C' },
  { name: 'Gold', hex: '#CA8A04' },
  { name: 'Obsidian', hex: '#1F2937' },
];

const STACK_COLORS = ['#38BDF8', '#C084FC', '#F472B6', '#FACC15'];

const EMPTY_FORM = {
  name: '',
  subtitle: '',
  description: '',
  category: 'Fashion',
  basePrice: '',
  marginPercent: '20',
  gstPercent: '12',
  price: '',
  stock: '',
  lowStockThreshold: '5',
  sizes: [],
  colors: [],
  imageUrl: '',
  backImageUrl: '',
  model3dUrl: '',
  accentColor: '#B91C1C',
  isFeatured: false,
  isActive: true,
};

function computeFinalPricing(baseVal, marginVal, gstVal) {
  const base = Number(baseVal);
  if (!Number.isFinite(base) || base <= 0) {
    return { marginAmount: 0, gstAmount: 0, finalPrice: '' };
  }
  const marginPct = Math.max(0, Number(marginVal) || 0);
  const gstPct = Math.max(0, Number(gstVal) || 0);
  const marginAmount = base * (marginPct / 100);
  const subtotalWithMargin = base + marginAmount;
  const gstAmount = subtotalWithMargin * (gstPct / 100);
  const finalPrice = Math.round(subtotalWithMargin + gstAmount);
  return {
    marginAmount: Number(marginAmount.toFixed(2)),
    gstAmount: Number(gstAmount.toFixed(2)),
    finalPrice: String(finalPrice),
  };
}

export function AdminProductsPage() {
  const { settings, ai3dConfigured, formatPrice } = useSettings();
  const has3dApiKey = Boolean(ai3dConfigured?.tripoApiKey || ai3dConfigured?.meshyApiKey);
  const [products, setProducts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [originalForm, setOriginalForm] = useState(EMPTY_FORM);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [bgTolerance, setBgTolerance] = useState(24);
  const [uploading, setUploading] = useState(false);
  const [capturingThumb, setCapturingThumb] = useState(false);
  const [mediaMode, setMediaMode] = useState('image');
  const [generating3d, setGenerating3d] = useState(false);
  const [model3dNote, setModel3dNote] = useState('');
  const [autofilling, setAutofilling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [data, anaData] = await Promise.all([
        productsApi.list({ includeInactive: 'true', limit: 100 }),
        adminApi.getAnalytics({ range: '30d' }).catch(() => null),
      ]);
      setProducts(data.products || []);
      if (anaData) setAnalytics(anaData);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setOriginalForm(EMPTY_FORM);
    setModel3dNote('');
    setMediaMode('image');
    setError('');
    setModalOpen(true);
  }

  function openEdit(prod) {
    setEditingId(prod._id);
    const snapshot = {
      name: prod.name || '',
      subtitle: prod.subtitle || '',
      description: prod.description || '',
      category: prod.category || '',
      basePrice:
        prod.basePrice !== null && prod.basePrice !== undefined ? String(prod.basePrice) : '',
      marginPercent: String(prod.marginPercent ?? 20),
      gstPercent: String(prod.gstPercent ?? 18),
      price: String(prod.price ?? ''),
      stock: String(prod.stock ?? ''),
      lowStockThreshold: String(prod.lowStockThreshold ?? 5),
      sizes: Array.isArray(prod.sizes) ? prod.sizes.map((s) => ({ ...s })) : [],
      colors: Array.isArray(prod.colors) ? prod.colors.map((c) => ({ ...c })) : [],
      imageUrl: prod.imageUrl || '',
      backImageUrl: prod.backImageUrl || '',
      model3dUrl: prod.model3dUrl || '',
      accentColor: prod.accentColor || '#B91C1C',
      isFeatured: Boolean(prod.isFeatured),
      isActive: Boolean(prod.isActive),
    };
    setForm(snapshot);
    setOriginalForm(snapshot);
    setMediaMode(!prod.imageUrl && prod.model3dUrl ? 'glb' : 'image');
    setModel3dNote(prod.model3dUrl ? 'Real .glb 3D model attached' : '');
    setError('');
    setModalOpen(true);
  }

  function updatePricingField(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const calc = computeFinalPricing(next.basePrice, next.marginPercent, next.gstPercent);
      if (next.basePrice !== '' && calc.finalPrice !== '') {
        next.price = calc.finalPrice;
      }
      return next;
    });
  }

  async function handleAutofill(force = false) {
    const name = form.name.trim();
    if (!name) return;
    if (!force && form.subtitle.trim() && form.description.trim()) return;

    setAutofilling(true);
    setError('');
    try {
      const { autofill } = await productsApi.autofill(name);
      setForm((prev) => {
        const next = {
          ...prev,
          category: autofill.category || prev.category,
          subtitle: force || !prev.subtitle.trim() ? autofill.subtitle : prev.subtitle,
          description: force || !prev.description.trim() ? autofill.description : prev.description,
          accentColor: autofill.accentColor || prev.accentColor,
          gstPercent: String(autofill.gstPercent ?? prev.gstPercent),
          marginPercent: String(autofill.marginPercent ?? prev.marginPercent),
        };
        const calc = computeFinalPricing(next.basePrice, next.marginPercent, next.gstPercent);
        if (next.basePrice !== '' && calc.finalPrice !== '') {
          next.price = calc.finalPrice;
        }
        return next;
      });
    } catch (err) {
      setError(err.message || 'Auto-fill failed.');
    } finally {
      setAutofilling(false);
    }
  }

  function isGlbFile(file) {
    return /\.(glb|gltf)$/i.test(file?.name || '') || /gltf/i.test(file?.type || '');
  }

  async function uploadDirectGlbFile(file) {
    setUploading(true);
    setError('');
    try {
      const up = await adminApi.uploadImage(file, 'models');
      setForm((prev) => ({ ...prev, model3dUrl: up.url }));
      setModel3dNote('Direct .glb 3D model attached');
      setMediaMode('glb');
    } catch (err) {
      setError(err.message || '.glb upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleGlbSnapshot(blob) {
    if (!blob || form.imageUrl?.trim() || capturingThumb) return;
    setCapturingThumb(true);
    try {
      const thumbFile = new File([blob], 'glb-thumbnail.png', { type: 'image/png' });
      const up = await adminApi.uploadImage(thumbFile, 'products');
      setForm((prev) => (prev.imageUrl?.trim() ? prev : { ...prev, imageUrl: up.url }));
    } catch {
      // Safe fallback
    } finally {
      setCapturingThumb(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (isGlbFile(file)) {
      await uploadDirectGlbFile(file);
      return;
    }
    setUploading(true);
    setError('');
    try {
      const fileToUpload = autoRemoveBg
        ? await removeImageBackground(file, Number(bgTolerance))
        : file;
      const data = await adminApi.uploadImage(fileToUpload, 'products');
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
    } catch (err) {
      setError(err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveBgFromUrl() {
    const raw = form.imageUrl.trim();
    if (!raw) return;
    setUploading(true);
    setError('');
    try {
      let source = resolveMediaUrl(raw);
      if (/^https?:\/\//i.test(raw)) {
        const proxied = await adminApi.fetchImageFromUrl(raw);
        source = proxied.dataUrl;
      }
      const cutoutFile = await removeImageBackground(source, Number(bgTolerance));
      const uploaded = await adminApi.uploadImage(cutoutFile, 'products');
      setForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
    } catch (err) {
      setError(err.message || 'Could not remove background from this image.');
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerate3d(targetId = editingId, sourceImg = form.imageUrl) {
    if (!sourceImg?.trim()) {
      setError('Add a product image first before generating a 3D model.');
      return;
    }
    setGenerating3d(true);
    setModel3dNote('Generating real .glb 3D model via AI...');
    setError('');
    try {
      const data = await productsApi.generate3d({
        productId: targetId || undefined,
        imageUrl: sourceImg.trim(),
      });
      setForm((prev) => ({ ...prev, model3dUrl: data.model3dUrl }));
      setModel3dNote(`3D .glb ready (${data.provider})`);
    } catch (err) {
      setModel3dNote('');
      setError(err.message || 'Could not generate 3D model.');
    } finally {
      setGenerating3d(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.imageUrl?.trim() && !form.model3dUrl?.trim()) {
      setError('Upload a product image or attach a direct .glb 3D model.');
      return;
    }
    const { sizes, colors } = normalizeVariantsPayload(form.sizes, form.colors);
    const derivedStock =
      form.stock !== ''
        ? Number(form.stock)
        : Math.max(
            sizes.reduce((a, s) => a + s.quantity, 0),
            colors.reduce((a, c) => a + c.quantity, 0),
            0
          );
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        basePrice: form.basePrice !== '' ? Number(form.basePrice) : null,
        marginPercent: Number(form.marginPercent || 0),
        gstPercent: Number(form.gstPercent || 0),
        stock: derivedStock,
        lowStockThreshold: Number(form.lowStockThreshold || 5),
        sizes,
        colors,
      };
      if (editingId) {
        await productsApi.update(editingId, payload);
      } else {
        await productsApi.create(payload);
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setError(err.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await productsApi.remove(id);
      await loadProducts();
    } catch {
      // Ignore
    }
  }

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q);
  });

  const liveBreakdown = computeFinalPricing(form.basePrice, form.marginPercent, form.gstPercent);

  const topSellers = analytics?.fullAnalysis?.topProducts || [];
  const salesByPid = new Map(topSellers.map((tp) => [tp.productId, tp]));
  const showcaseProducts = products.slice(0, 4);
  const stackedDays = analytics?.fullAnalysis?.productAnalytics?.stackedDailyUnits || [];
  const ratingDist = analytics?.fullAnalysis?.productAnalytics?.ratingDistribution || {
    average: 0,
    totalReviews: 0,
    stars: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, pct: 0 })),
  };
  const stackedLegend = topSellers.slice(0, 4);
  const maxStackTotal = Math.max(
    1,
    ...stackedDays.map((d) =>
      stackedLegend.reduce((sum, tp) => sum + (d.byProduct?.[tp.productId] || 0), 0)
    )
  );

  return (
    <div className="space-y-6 text-xs">
      {/* Header matching `00:07.000` */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Products ({products.length})
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            3D catalog showcase, Size/Color variants, Auto-Fill GST pricing &amp; velocity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadProducts}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 text-white px-4 py-2 font-bold uppercase tracking-wider shadow-lg shadow-indigo-500/20 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {loading && products.length === 0 ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          {/* Showcase Cards Row (up to 4 featured/top products matching `00:07.000`) */}
          {showcaseProducts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {showcaseProducts.map((prod, idx) => {
                const stat = salesByPid.get(prod._id);
                const lowStock = prod.stock <= (prod.lowStockThreshold ?? 5);
                const sparkPts = stat?.sparkline?.length >= 2 ? stat.sparkline : [0, prod.stock || 1];
                const maxSpk = Math.max(1, ...sparkPts);
                const dPath = sparkPts
                  .map(
                    (v, i) =>
                      `${i === 0 ? 'M' : 'L'} ${((i / Math.max(1, sparkPts.length - 1)) * 180 + 4).toFixed(1)} ${(26 - (v / maxSpk) * 20).toFixed(1)}`
                  )
                  .join(' ');

                return (
                  <AuroraCard
                    key={prod._id}
                    glow={idx % 2 === 0 ? 'indigo' : 'cyan'}
                    padding="p-4"
                    className="group cursor-pointer hover:border-indigo-400/40 transition"
                  >
                    <div onClick={() => openEdit(prod)} className="space-y-3">
                      <div
                        className="relative h-28 rounded-xl p-3 flex items-center justify-center overflow-hidden"
                        style={{
                          background: `radial-gradient(circle, ${prod.accentColor || '#1D4ED8'}55 0%, rgba(7,11,22,0.9) 100%)`,
                        }}
                      >
                        {prod.isFeatured ? (
                          <span className="absolute top-2 left-2 rounded-full bg-white/15 backdrop-blur-md px-2 py-0.5 text-[9px] font-bold text-white">
                            Featured
                          </span>
                        ) : prod.model3dUrl ? (
                          <span className="absolute top-2 left-2 rounded-full bg-indigo-500/35 px-2 py-0.5 text-[9px] font-bold text-indigo-100">
                            3D .GLB
                          </span>
                        ) : null}
                        <ProductThumbnail
                          src={prod.imageUrl}
                          hasModel={Boolean(prod.model3dUrl)}
                          alt={prod.name}
                          className="h-full object-contain drop-shadow-lg group-hover:scale-105 transition-transform"
                        />
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">
                            {prod.category}
                          </p>
                          <p className="text-sm font-bold text-white truncate">{prod.name}</p>
                        </div>
                        <span className="font-mono-tabular text-sm font-black text-white shrink-0">
                          {formatPrice(prod.price)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">
                          <strong className="font-mono-tabular text-white">{prod.stock}</strong> in stock
                        </span>
                        <span className={lowStock ? 'text-rose-300 font-bold' : 'text-emerald-300'}>
                          {lowStock ? 'Low stock' : 'Healthy'}
                        </span>
                      </div>

                      <div className="pt-1 border-t border-white/[0.06] flex items-end justify-between gap-2">
                        <div>
                          <p className="text-[9px] text-slate-400">Sold (30d)</p>
                          <p className="font-mono-tabular text-base font-black text-white">
                            {stat?.unitsSold || 0}
                          </p>
                        </div>
                        <svg viewBox="0 0 188 30" className="w-24 h-7">
                          <path
                            d={dPath}
                            fill="none"
                            stroke={lowStock ? '#FB7185' : '#38BDF8'}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    </div>
                  </AuroraCard>
                );
              })}
            </div>
          )}

          {/* Middle Bento Row: Units Sold Stacked Bar + Inventory Health + Ratings & Reviews */}
          {products.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <AuroraCard className="lg:col-span-5" glow="cyan">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">Units sold by product</h2>
                    <div className="flex flex-wrap gap-2.5 mt-1 text-[10px] text-slate-400">
                      {stackedLegend.map((tp, i) => (
                        <span key={tp.productId} className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: STACK_COLORS[i % STACK_COLORS.length] }}
                          />
                          {tp.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-white">
                    {analytics?.fullAnalysis?.summary?.totalUnitsSold || 0} units
                  </span>
                </div>

                {stackedLegend.length === 0 ? (
                  <p className="py-12 text-center text-slate-500">
                    Unit velocity bars populate as orders arrive.
                  </p>
                ) : (
                  <div className="h-36 flex items-end gap-2 pt-2">
                    {stackedDays.map((dayRow) => (
                      <div
                        key={dayRow.date}
                        className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                      >
                        <div className="w-full max-w-[26px] flex flex-col-reverse justify-start gap-0.5 h-28">
                          {stackedLegend.map((tp, idx) => {
                            const qty = dayRow.byProduct?.[tp.productId] || 0;
                            if (!qty) return null;
                            const hPct = Math.max(8, Math.round((qty / maxStackTotal) * 100));
                            return (
                              <div
                                key={tp.productId}
                                title={`${dayRow.label} · ${tp.name}: ${qty}`}
                                className="w-full rounded-sm"
                                style={{
                                  height: `${hPct}%`,
                                  backgroundColor: STACK_COLORS[idx % STACK_COLORS.length],
                                }}
                              />
                            );
                          })}
                        </div>
                        <span className="font-mono-tabular text-[9px] text-slate-500 truncate max-w-full">
                          {dayRow.label.split(' ')[0]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </AuroraCard>

              <AuroraCard className="lg:col-span-4" glow="indigo">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">Inventory health</h2>
                    <p className="text-[11px] text-slate-400">Stock vs alert threshold</p>
                  </div>
                  <Link
                    to="/admin/inventory"
                    className="text-[11px] font-bold text-indigo-300 hover:text-white"
                  >
                    Open Console →
                  </Link>
                </div>

                <div className="space-y-3">
                  {products.slice(0, 4).map((p) => {
                    const thresh = p.lowStockThreshold ?? 5;
                    const isLow = (p.stock || 0) <= thresh;
                    const fillPct = Math.min(100, Math.round(((p.stock || 0) / Math.max(thresh * 3, 12)) * 100));
                    return (
                      <div key={p._id} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200 truncate pr-2">{p.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isLow
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {isLow ? 'Reorder' : 'Healthy'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isLow ? 'bg-rose-500' : 'bg-cyan-400'
                              }`}
                              style={{ width: `${Math.max(p.stock > 0 ? 10 : 0, fillPct)}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular shrink-0">
                            {p.stock} / alert {thresh}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AuroraCard>

              <AuroraCard className="lg:col-span-3" glow="violet">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">Ratings &amp; reviews</h2>
                    <p className="text-[11px] text-slate-400">
                      {ratingDist.totalReviews} verified reviews
                    </p>
                  </div>
                </div>

                <div className="flex items-baseline gap-2 mb-3">
                  <span className="font-mono-tabular text-3xl font-black text-white">
                    {ratingDist.average || '0.0'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= Math.round(ratingDist.average)
                            ? 'fill-amber-300 text-amber-300'
                            : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {ratingDist.stars.map((st) => (
                    <div key={st.star} className="flex items-center gap-2 text-[10px]">
                      <span className="font-mono-tabular text-slate-400 w-5">{st.star}★</span>
                      <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-fuchsia-400"
                          style={{ width: `${st.pct}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-slate-400 w-7 text-right">
                        {st.pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </AuroraCard>
            </div>
          )}
        </>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products or category..."
          className="w-full rounded-xl border border-white/[0.1] bg-[#0B101E] pl-10 pr-4 py-2 text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
        />
      </div>

      {/* Product Table */}
      <AuroraCard padding="p-0" glow="none">
        {loading && products.length === 0 ? null : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-base font-bold text-white uppercase">No products yet</p>
            <p className="text-slate-400">
              Click “Add Product”, enter a short name to auto-fill details, upload an image or direct `.glb`, and configure Size/Color stock.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-white/[0.03] border-b border-white/[0.08] font-mono-tabular text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Final Price</th>
                  <th className="px-4 py-3.5">Stock</th>
                  <th className="px-4 py-3.5">Hero / Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((prod) => (
                  <tr key={prod._id} className="hover:bg-white/[0.025]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-12 w-12 shrink-0 rounded-xl p-1.5 flex items-center justify-center"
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
                          <p className="text-[11px] text-slate-400">{prod.subtitle}</p>
                          {(prod.sizes?.length > 0 || prod.colors?.length > 0) && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {prod.sizes?.map((s) => (
                                <span
                                  key={s.label}
                                  className="rounded-md bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-slate-200"
                                >
                                  {s.label}: {s.quantity}
                                </span>
                              ))}
                              {prod.colors?.map((c) => (
                                <span
                                  key={c.name}
                                  className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-slate-200"
                                >
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: c.hex || '#6B7280' }}
                                  />
                                  {c.name}: {c.quantity}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-200">{prod.category}</td>
                    <td className="px-4 py-3.5 font-mono-tabular font-bold text-white">
                      {formatPrice(prod.price)}
                      {prod.gstPercent !== undefined && (
                        <span className="block text-[10px] font-normal text-slate-400">
                          Incl. {prod.gstPercent}% GST
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular font-bold">
                      <span
                        className={
                          prod.stock <= (prod.lowStockThreshold ?? 5)
                            ? 'text-rose-300'
                            : 'text-emerald-300'
                        }
                      >
                        {prod.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 space-x-1.5">
                      {prod.isFeatured && (
                        <span className="inline-block rounded-full bg-amber-400/20 border border-amber-400/35 text-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          Featured
                        </span>
                      )}
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          prod.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {prod.isActive ? 'Active' : 'Hidden'}
                      </span>
                      {prod.model3dUrl && (
                        <span className="inline-block rounded-full bg-indigo-500/25 border border-indigo-400/35 text-indigo-200 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          3D .GLB
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(prod)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/[0.14] bg-white/[0.05] text-white px-3 py-1.5 font-bold hover:bg-indigo-500 transition cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(prod._id)}
                        className="inline-flex items-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 p-1.5 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                        title="Delete product"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AuroraCard>

      {/* Dark Aurora Add / Edit Modal (100% logic preserved!) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-[#0B101E] border border-white/[0.14] text-slate-100 p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6 border-b border-white/[0.08] pb-4">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-indigo-300">
                  SMART 3D CATALOG &amp; AUTO GST
                </p>
                <h2 className="text-2xl font-black uppercase text-white">
                  {editingId ? 'Edit Product' : 'Add Smart 3D Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-6">
                  <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Product Name
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    onBlur={() => handleAutofill(false)}
                    placeholder="e.g. Shirt, Headphones, Watch..."
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-4 py-2.5 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-4 py-2.5 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    disabled={autofilling || !form.name.trim()}
                    onClick={() => handleAutofill(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-[#141210] hover:bg-white py-2.5 px-3 font-black uppercase cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {autofilling ? 'Fetching...' : 'Auto-Fill'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Tagline / Subtitle
                </label>
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-4 py-2.5 text-sm text-white"
                />
              </div>

              {/* Pricing Calculator */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-4 space-y-3">
                <p className="font-bold uppercase tracking-wider text-slate-300">
                  Pricing: Original Price + Margin + Current GST → Final Selling Price
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Original Price ({settings.currencySymbol})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.basePrice}
                      onChange={(e) => updatePricingField('basePrice', e.target.value)}
                      placeholder="e.g. 900"
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-sm font-mono-tabular text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Margin (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.marginPercent}
                      onChange={(e) => updatePricingField('marginPercent', e.target.value)}
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-sm font-mono-tabular text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      GST (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.gstPercent}
                      onChange={(e) => updatePricingField('gstPercent', e.target.value)}
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-sm font-mono-tabular text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-emerald-300 mb-1">
                      Final Price ({settings.currencySymbol})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      className="w-full rounded-xl border-2 border-indigo-400 bg-[#070B16] px-3 py-2 text-sm font-mono-tabular font-black text-white"
                    />
                  </div>
                </div>

                {form.basePrice !== '' && Number(form.basePrice) > 0 && (
                  <p className="font-mono-tabular text-[11px] text-slate-300">
                    Base {formatPrice(form.basePrice)} + Margin ({form.marginPercent}%:{' '}
                    {formatPrice(liveBreakdown.marginAmount)}) + GST ({form.gstPercent}%:{' '}
                    {formatPrice(liveBreakdown.gstAmount)}) ={' '}
                    <strong className="text-cyan-300">
                      {formatPrice(liveBreakdown.finalPrice)}
                    </strong>
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Stock Quantity
                    </label>
                    <input
                      type="number"
                      min="0"
                      required={!(form.sizes?.length || form.colors?.length)}
                      value={form.stock}
                      onChange={(e) => setForm({ ...form, stock: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-sm font-mono-tabular text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Low Stock Alert
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.lowStockThreshold}
                      onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-sm font-mono-tabular text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Size Chart & Color Variants Builder */}
              <ProductVariantsEditor
                theme="dark"
                sizes={form.sizes}
                colors={form.colors}
                onChangeSizes={(nextSizes) =>
                  setForm((prev) => {
                    const sizeSum = nextSizes.reduce(
                      (a, s) => a + Math.max(0, Number(s?.quantity) || 0),
                      0
                    );
                    const colorSum = (prev.colors || []).reduce(
                      (a, c) => a + Math.max(0, Number(c?.quantity) || 0),
                      0
                    );
                    const prevSum = Math.max(
                      (prev.sizes || []).reduce(
                        (a, s) => a + Math.max(0, Number(s?.quantity) || 0),
                        0
                      ),
                      colorSum
                    );
                    const nextSum = Math.max(sizeSum, colorSum);
                    const shouldAutoSync = prev.stock === '' || Number(prev.stock) === prevSum;
                    return {
                      ...prev,
                      sizes: nextSizes,
                      stock: shouldAutoSync && nextSum > 0 ? String(nextSum) : prev.stock,
                    };
                  })
                }
                onChangeColors={(nextColors) =>
                  setForm((prev) => {
                    const sizeSum = (prev.sizes || []).reduce(
                      (a, s) => a + Math.max(0, Number(s?.quantity) || 0),
                      0
                    );
                    const colorSum = nextColors.reduce(
                      (a, c) => a + Math.max(0, Number(c?.quantity) || 0),
                      0
                    );
                    const prevSum = Math.max(
                      sizeSum,
                      (prev.colors || []).reduce(
                        (a, c) => a + Math.max(0, Number(c?.quantity) || 0),
                        0
                      )
                    );
                    const nextSum = Math.max(sizeSum, colorSum);
                    const shouldAutoSync = prev.stock === '' || Number(prev.stock) === prevSum;
                    return {
                      ...prev,
                      colors: nextColors,
                      stock: shouldAutoSync && nextSum > 0 ? String(nextSum) : prev.stock,
                    };
                  })
                }
                onSyncTotalStock={(synced) =>
                  setForm((prev) => ({ ...prev, stock: String(synced) }))
                }
              />

              {/* Product Media — Product Image or Direct 3D (.GLB) */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="font-bold uppercase tracking-wider text-slate-300">
                      Product Media
                    </label>
                    <div className="inline-flex rounded-full bg-[#070B16] p-0.5 border border-white/[0.1]">
                      <button
                        type="button"
                        onClick={() => setMediaMode('image')}
                        className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                          mediaMode === 'image'
                            ? 'bg-indigo-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Product Image
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaMode('glb')}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                          mediaMode === 'glb'
                            ? 'bg-indigo-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Box className="h-3 w-3" />
                        Direct 3D (.GLB)
                      </button>
                    </div>
                  </div>

                  {mediaMode === 'image' && (
                    <label className="inline-flex items-center gap-1.5 font-bold text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoRemoveBg}
                        onChange={(e) => setAutoRemoveBg(e.target.checked)}
                      />
                      Auto-remove background on upload
                    </label>
                  )}
                </div>

                {mediaMode === 'image' ? (
                  <>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        required={!form.model3dUrl?.trim()}
                        value={form.imageUrl}
                        onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                        placeholder="Image URL (https://... or /uploads/...)"
                        className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3.5 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={uploading || !form.imageUrl.trim()}
                        onClick={handleRemoveBgFromUrl}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/20 border border-amber-400/35 text-amber-200 hover:bg-amber-400 hover:text-[#141210] px-3 py-2 font-bold uppercase cursor-pointer disabled:opacity-45"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Remove BG
                      </button>
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white px-4 py-2 font-bold uppercase cursor-pointer transition">
                        <Upload className="h-3.5 w-3.5" />
                        {uploading ? 'Processing...' : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/*,.glb,.gltf"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span>Cutout Tolerance: {bgTolerance}</span>
                      <input
                        type="range"
                        min="18"
                        max="85"
                        value={bgTolerance}
                        onChange={(e) => setBgTolerance(Number(e.target.value))}
                        className="flex-1 max-w-44"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        required={!form.imageUrl?.trim()}
                        value={form.model3dUrl || ''}
                        onChange={(e) => setForm({ ...form, model3dUrl: e.target.value })}
                        placeholder=".glb / .gltf URL (https://... or /uploads/...)"
                        className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3.5 py-2 text-xs text-white"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white px-4 py-2 font-bold uppercase cursor-pointer transition">
                        <Box className="h-3.5 w-3.5" />
                        {uploading ? 'Uploading...' : 'Upload .GLB'}
                        <input
                          type="file"
                          accept=".glb,.gltf"
                          onChange={(ev) => {
                            const f = ev.target.files?.[0];
                            ev.target.value = '';
                            if (f) uploadDirectGlbFile(f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Upload a 3D <code>.glb</code> / <code>.gltf</code> file directly—no photo required. A card thumbnail auto-captures on load, or attach a custom cover image below.
                    </p>
                  </div>
                )}

                {(form.imageUrl || form.model3dUrl) && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                    <div
                      style={{
                        background: `radial-gradient(circle, ${form.accentColor} 0%, #070B16 100%)`,
                      }}
                      className="h-44 w-44 shrink-0 rounded-2xl p-2 flex items-center justify-center shadow-lg border border-white/10"
                    >
                      <Product3DViewer
                        imageUrl={form.imageUrl}
                        backImageUrl={form.backImageUrl}
                        model3dUrl={form.model3dUrl}
                        accentColor={form.accentColor}
                        spinning
                        interactive
                        onSnapshot={form.model3dUrl && !form.imageUrl ? handleGlbSnapshot : null}
                      />
                    </div>
                    <div className="space-y-2.5 flex-1 w-full text-[11px] text-slate-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-white">
                          {form.model3dUrl
                            ? 'Real 3D .GLB Model Preview (drag to orbit 360°)'
                            : 'Editorial Floating Showcase Preview'}
                        </p>
                        {has3dApiKey && form.imageUrl && (
                          <button
                            type="button"
                            disabled={generating3d}
                            onClick={() => handleGenerate3d()}
                            className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-[#141210] hover:bg-white px-3.5 py-1.5 font-black uppercase cursor-pointer disabled:opacity-50 transition"
                          >
                            {generating3d ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Box className="h-3.5 w-3.5" />
                            )}
                            {generating3d ? 'Generating...' : 'Generate 3D (.glb)'}
                          </button>
                        )}
                      </div>

                      {model3dNote && (
                        <p className="font-semibold text-indigo-200 bg-indigo-500/15 border border-indigo-400/25 rounded-xl px-3 py-1.5">
                          {model3dNote}
                        </p>
                      )}

                      {mediaMode === 'glb' ? (
                        <div className="flex gap-2">
                          <input
                            value={form.imageUrl || ''}
                            onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                            placeholder={
                              capturingThumb
                                ? 'Capturing 3D card thumbnail...'
                                : 'Optional Cover Image URL (auto-captured from .glb)'
                            }
                            className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-1.5 text-xs text-white"
                          />
                          <label className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 font-bold uppercase cursor-pointer">
                            <Upload className="h-3 w-3" />
                            Cover
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-2">
                            <input
                              value={form.backImageUrl || ''}
                              onChange={(e) => setForm({ ...form, backImageUrl: e.target.value })}
                              placeholder="Optional Back Image URL (for Front/Back flip)"
                              className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-1.5 text-xs text-white"
                            />
                            <label className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 font-bold uppercase cursor-pointer">
                              <Upload className="h-3 w-3" />
                              Back
                              <input
                                type="file"
                                accept="image/*"
                                onChange={async (ev) => {
                                  const f = ev.target.files?.[0];
                                  if (!f) return;
                                  setUploading(true);
                                  try {
                                    const processed = autoRemoveBg
                                      ? await removeImageBackground(f, Number(bgTolerance))
                                      : f;
                                    const up = await adminApi.uploadImage(processed, 'products');
                                    setForm((prev) => ({ ...prev, backImageUrl: up.url }));
                                  } catch (err) {
                                    setError(err.message);
                                  } finally {
                                    setUploading(false);
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div className="flex gap-2">
                            <input
                              value={form.model3dUrl || ''}
                              onChange={(e) => setForm({ ...form, model3dUrl: e.target.value })}
                              placeholder="Optional .glb / .gltf 3D model URL"
                              className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-1.5 text-xs text-white"
                            />
                            <label className="inline-flex items-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 font-bold uppercase cursor-pointer">
                              <Upload className="h-3 w-3" />
                              GLB
                              <input
                                type="file"
                                accept=".glb,.gltf"
                                onChange={(ev) => {
                                  const f = ev.target.files?.[0];
                                  ev.target.value = '';
                                  if (f) uploadDirectGlbFile(f);
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Card &amp; Hero Spotlight Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setForm({ ...form, accentColor: c.hex })}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                      className={`h-8 w-8 rounded-full border-2 cursor-pointer transition ${
                        form.accentColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/25'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={form.accentColor}
                    onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                    className="h-8 w-12 rounded-lg border border-white/15 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-slate-200">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  Show in Hero Spotlight
                </label>
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  Active on Storefront
                </label>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-2.5 text-rose-200 font-semibold">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                {JSON.stringify(form) !== JSON.stringify(originalForm) && (
                  <button
                    type="button"
                    onClick={() => setForm(originalForm)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-4 py-2.5 font-bold uppercase text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo Edits
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/15 px-5 py-2.5 font-bold uppercase text-slate-200 cursor-pointer hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-6 py-2.5 font-bold uppercase hover:from-emerald-500 hover:to-emerald-500 transition cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
