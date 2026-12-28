import {
  CheckCircle2,
  Clock,
  Edit3,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AuroraCard,
  AuroraSkeletonLayout,
  SparklineKpiCard,
} from '../../components/admin/AdminAuroraUi';
import { PromotionCardPreview } from '../../components/home/PromotionsShowcase';
import { useSettings } from '../../context/SettingsContext';
import { adminApi, promotionsApi } from '../../services/api';

const TYPE_OPTIONS = [
  { id: 'bento_ad_card', label: 'Holographic Ad Card' },
  { id: 'spotlight_banner', label: 'Wide Spotlight Banner' },
  { id: 'ticker_banner', label: 'Announcement Ticker Bar' },
  { id: 'coupon_offer', label: 'Coupon Deal Card' },
];

const STYLE_PRESETS = [
  { id: 'crimson_drop', label: 'Crimson Drop' },
  { id: 'aurora_glass', label: 'Aurora Glass' },
  { id: 'gold_flash', label: 'Gold Flash' },
  { id: 'neon_cyber', label: 'Cyber Neon' },
];

const EMPTY_PROMO = {
  title: '',
  subtitle: '',
  badgeText: 'FLASH DROP',
  description: '',
  type: 'bento_ad_card',
  code: '',
  discountType: 'percent',
  discountValue: '15',
  minOrderAmount: '0',
  usageLimit: '0',
  mediaUrl: '',
  ctaLabel: 'Shop Offer',
  ctaLink: '/#shop-grid',
  accentColor: '#B91C1C',
  stylePreset: 'crimson_drop',
  startsAt: '',
  endsAt: '',
  priority: '0',
  isActive: true,
};

function toDateTimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminPromotionsPage() {
  const { settings } = useSettings();
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PROMO);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadPromos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await promotionsApi.adminList();
      setPromotions(data.promotions || []);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPromos();
  }, [loadPromos]);

  const metrics = useMemo(() => {
    const activeCount = promotions.filter((p) => p.isActive).length;
    const bannerAds = promotions.filter((p) =>
      ['bento_ad_card', 'spotlight_banner', 'ticker_banner'].includes(p.type)
    ).length;
    const couponCodes = promotions.filter((p) => Boolean(p.code)).length;
    const totalRedemptions = promotions.reduce((acc, p) => acc + Number(p.usedCount || 0), 0);
    return { activeCount, bannerAds, couponCodes, totalRedemptions };
  }, [promotions]);

  const filtered = useMemo(() => {
    return promotions.filter((p) => {
      if (filter === 'active') return p.isActive;
      if (filter === 'paused') return !p.isActive;
      if (['ticker_banner', 'spotlight_banner', 'bento_ad_card', 'coupon_offer'].includes(filter)) {
        return p.type === filter;
      }
      return true;
    });
  }, [promotions, filter]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_PROMO);
    setError('');
    setModalOpen(true);
  }

  function openEdit(promo) {
    setEditingId(promo._id);
    setForm({
      title: promo.title || '',
      subtitle: promo.subtitle || '',
      badgeText: promo.badgeText || 'FLASH DROP',
      description: promo.description || '',
      type: promo.type || 'bento_ad_card',
      code: promo.code || '',
      discountType: promo.discountType || 'none',
      discountValue: String(promo.discountValue ?? 0),
      minOrderAmount: String(promo.minOrderAmount ?? 0),
      usageLimit: String(promo.usageLimit ?? 0),
      mediaUrl: promo.mediaUrl || '',
      ctaLabel: promo.ctaLabel || 'Shop Offer',
      ctaLink: promo.ctaLink || '/#shop-grid',
      accentColor: promo.accentColor || '#B91C1C',
      stylePreset: promo.stylePreset || 'crimson_drop',
      startsAt: toDateTimeLocal(promo.startsAt),
      endsAt: toDateTimeLocal(promo.endsAt),
      priority: String(promo.priority ?? 0),
      isActive: Boolean(promo.isActive),
    });
    setError('');
    setModalOpen(true);
  }

  async function handleMediaUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploading(true);
    setError('');
    try {
      const res = await adminApi.uploadImage(file, 'promos');
      setForm((prev) => ({ ...prev, mediaUrl: res.url }));
    } catch (err) {
      setError(err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        discountValue: Number(form.discountValue || 0),
        minOrderAmount: Number(form.minOrderAmount || 0),
        usageLimit: Number(form.usageLimit || 0),
        priority: Number(form.priority || 0),
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      };
      if (editingId) {
        await promotionsApi.update(editingId, payload);
      } else {
        await promotionsApi.create(payload);
      }
      setModalOpen(false);
      await loadPromos();
    } catch (err) {
      setError(err.message || 'Could not save promotion.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id) {
    try {
      await promotionsApi.toggle(id);
      await loadPromos();
    } catch {
      // Ignore
    }
  }

  async function handleDelete(id) {
    try {
      await promotionsApi.remove(id);
      await loadPromos();
    } catch {
      // Ignore
    }
  }

  const sym = settings.currencySymbol || '₹';

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Promotions, Ads &amp; Banners ({promotions.length})
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Launch flash offers, ticker announcements, holographic ad cards &amp; checkout coupon codes
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPromos}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 text-white px-4 py-2 font-bold uppercase tracking-wider shadow-lg shadow-indigo-500/20 cursor-pointer transition"
          >
            <Plus className="h-4 w-4" />
            New Promotion
          </button>
        </div>
      </div>

      {loading && promotions.length === 0 ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SparklineKpiCard
              title="Active Campaigns"
              value={metrics.activeCount}
              subtitle="currently live on storefront"
              icon={CheckCircle2}
              accentColor="#34D399"
              glow="emerald"
            />
            <SparklineKpiCard
              title="Ad Cards & Banners"
              value={metrics.bannerAds}
              subtitle="visual promos configured"
              icon={Megaphone}
              accentColor="#38BDF8"
              glow="cyan"
            />
            <SparklineKpiCard
              title="Coupon Codes"
              value={metrics.couponCodes}
              subtitle="checkout discount rules"
              icon={Tag}
              accentColor="#C084FC"
              glow="violet"
            />
            <SparklineKpiCard
              title="Total Redemptions"
              value={metrics.totalRedemptions}
              subtitle="verified orders discounted"
              icon={Sparkles}
              accentColor="#FACC15"
              glow="indigo"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Live' },
              { id: 'paused', label: 'Paused' },
              ...TYPE_OPTIONS,
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  filter === tab.id
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <AuroraCard className="p-12 text-center space-y-2" glow="none">
              <p className="text-base font-bold text-white uppercase">No promotions yet</p>
              <p className="text-slate-400">
                Click “New Promotion” to publish an ad banner, flash deal countdown, or checkout coupon code.
              </p>
            </AuroraCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filtered.map((promo) => (
                <AuroraCard key={promo._id} glow="indigo" className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            promo.isActive
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {promo.isActive ? 'Live' : 'Paused'}
                        </span>
                        <span className="rounded-full bg-indigo-500/20 border border-indigo-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-200">
                          {TYPE_OPTIONS.find((t) => t.id === promo.type)?.label || promo.type}
                        </span>
                        {promo.code && (
                          <span className="rounded-full bg-amber-400/20 border border-amber-400/30 px-2.5 py-0.5 font-mono-tabular text-[10px] font-black text-amber-200">
                            CODE: {promo.code}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-extrabold text-white">{promo.title}</h3>
                      {promo.subtitle && <p className="text-slate-400">{promo.subtitle}</p>}
                    </div>

                    <div className="text-right font-mono-tabular">
                      <p className="text-sm font-black text-cyan-300">
                        {promo.discountType === 'percent'
                          ? `${promo.discountValue}% OFF`
                          : promo.discountType === 'flat'
                            ? `${sym}${promo.discountValue} OFF`
                            : 'Ad / Banner'}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Used: {promo.usedCount || 0}
                        {promo.usageLimit > 0 ? ` / ${promo.usageLimit}` : ''}
                      </p>
                    </div>
                  </div>

                  {promo.endsAt && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      Ends: {new Date(promo.endsAt).toLocaleString()}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => handleToggle(promo._id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] px-3 py-1.5 font-bold uppercase text-slate-200 cursor-pointer"
                    >
                      {promo.isActive ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5 text-amber-300" />
                          Pause
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5 text-emerald-300" />
                          Activate
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(promo)}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/25 border border-indigo-400/35 text-indigo-100 hover:bg-indigo-500 px-3 py-1.5 font-bold uppercase cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(promo._id)}
                      className="inline-flex items-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 p-1.5 hover:bg-rose-500 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </AuroraCard>
              ))}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Promotion Modal with Live Preview */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-3xl bg-[#0B101E] border border-white/[0.14] text-slate-100 p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6 border-b border-white/[0.08] pb-4">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-indigo-300">
                  PROMOTIONS &amp; AD ENGINE
                </p>
                <h2 className="text-2xl font-black uppercase text-white">
                  {editingId ? 'Edit Promotion' : 'Launch Promotion / Ad'}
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

            <form onSubmit={handleSave} className="space-y-4">
              {/* Live Storefront Card Preview */}
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wider text-[10px] text-slate-400">
                  Live Storefront Card Preview
                </p>
                <PromotionCardPreview
                  promo={{
                    ...form,
                    discountValue: Number(form.discountValue || 0),
                    minOrderAmount: Number(form.minOrderAmount || 0),
                  }}
                  currencySymbol={sym}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Promotion Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2.5 text-white font-bold"
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Visual Style Preset
                  </label>
                  <select
                    value={form.stylePreset}
                    onChange={(e) => setForm({ ...form, stylePreset: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2.5 text-white font-bold"
                  >
                    {STYLE_PRESETS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Badge Text
                  </label>
                  <input
                    value={form.badgeText}
                    onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
                    placeholder="FLASH DROP"
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                  />
                </div>
                <div className="sm:col-span-8">
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Headline Title
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Weekend Archive Drop"
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Subtitle
                  </label>
                  <input
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    placeholder="Extra 15% off curated essentials"
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Promo / Coupon Code (optional)
                  </label>
                  <input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. DROP20"
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 font-mono-tabular uppercase font-bold text-amber-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Terms or campaign highlight..."
                  className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                />
              </div>

              {/* Discount Rules */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-2.5 py-2 text-white font-bold"
                  >
                    <option value="none">None (Ad Only)</option>
                    <option value="percent">% Off</option>
                    <option value="flat">Flat {sym} Off</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Value
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-2.5 py-2 font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Min Order ({sym})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-2.5 py-2 font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Usage Limit (0=∞)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.usageLimit}
                    onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-2.5 py-2 font-mono-tabular text-white"
                  />
                </div>
              </div>

              {/* Media Upload + CTA + Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Ad / Banner Visual (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={form.mediaUrl}
                      onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                      placeholder="https://... or /uploads/..."
                      className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                    />
                    <label className="inline-flex items-center gap-1 rounded-xl bg-indigo-500 text-white px-3 py-2 font-bold uppercase cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? '...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMediaUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                      CTA Label
                    </label>
                    <input
                      value={form.ctaLabel}
                      onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                      CTA Link
                    </label>
                    <input
                      value={form.ctaLink}
                      onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
                      placeholder="/#shop-grid"
                      className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Starts At (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Ends At (live countdown)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 text-white [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-[10px] text-slate-300 mb-1">
                    Accent Color &amp; Priority
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.accentColor}
                      onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                      className="h-9 w-12 rounded-lg border border-white/15 bg-transparent cursor-pointer"
                    />
                    <input
                      type="number"
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                      placeholder="Priority"
                      className="flex-1 rounded-xl border border-white/[0.14] bg-[#070B16] px-3 py-2 font-mono-tabular text-white"
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Publish live on storefront
              </label>

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-2.5 text-rose-200 font-semibold">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/15 px-5 py-2.5 font-bold uppercase text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-6 py-2.5 font-bold uppercase hover:from-emerald-500 hover:to-emerald-500 transition cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Promotion' : 'Launch Promotion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
