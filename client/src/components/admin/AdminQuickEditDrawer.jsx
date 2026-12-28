import { Box, History, Loader2, Pencil, Plus, RotateCcw, Save, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { adminApi, productsApi, resolveMediaUrl } from '../../services/api';
import { removeImageBackground } from '../../utils/removeImageBackground';
import { normalizeVariantsPayload } from '../../utils/variants';
import { ProductVariantsEditor } from './ProductVariantsEditor';

const SECTION_MAP = {
  hero: { settingsKey: 'headings', title: 'Edit Hero Section' },
  catalog: { settingsKey: 'headings', title: 'Edit Catalog Heading' },
  carousel: { settingsKey: 'headings', title: 'Edit Carousel Heading' },
  newsletter: { settingsKey: 'headings', title: 'Edit Footer & Newsletter' },
  bundle: { settingsKey: 'bundle', title: 'Edit Bundle Builder' },
  story: { settingsKey: 'story', title: 'Edit Story Chapters' },
  faqs: { settingsKey: 'faqs', title: 'Edit Q&A Section' },
};

export function AdminEditPill({ label = 'Edit', onClick, className = '' }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return null;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] text-[#141210] hover:bg-white px-3 py-1.5 text-[11px] font-black uppercase tracking-wider shadow-lg transition cursor-pointer ${className}`}
    >
      <Pencil className="h-3 w-3" />
      {label}
    </button>
  );
}

export function AdminQuickEditDrawer({ target, onClose, onProductSaved }) {
  const { isAdmin } = useAuth();
  const {
    settings,
    canUndoSections,
    ai3dConfigured,
    refreshAdminSettings,
    updateSettingsSection,
    undoSettingsSection,
  } = useSettings();
  const has3dApiKey = Boolean(ai3dConfigured?.tripoApiKey || ai3dConfigured?.meshyApiKey);

  const [draft, setDraft] = useState(null);
  const [prevProductSnapshot, setPrevProductSnapshot] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [drawerMediaMode, setDrawerMediaMode] = useState('image');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    if (!target || !isAdmin) {
      setDraft(null);
      return;
    }
    setMsg('');
    setError('');
    if (target.type === 'product') {
      setDraft({ ...target.product });
      setDrawerMediaMode(
        !target.product.imageUrl && target.product.model3dUrl ? 'glb' : 'image'
      );
      setPrevProductSnapshot(null);
    } else {
      setDraft({ ...settingsRef.current });
      refreshAdminSettings();
    }
  }, [target, isAdmin, refreshAdminSettings]);

  if (!target || !isAdmin || !draft) return null;

  const isProduct = target.type === 'product';
  const meta = !isProduct ? SECTION_MAP[target.section] : null;
  const settingsKey = meta?.settingsKey;
  const canUndoServer = !isProduct && settingsKey && canUndoSections.includes(settingsKey);

  async function handleSave() {
    setSaving(true);
    setMsg('');
    setError('');
    try {
      if (isProduct) {
        const before = { ...target.product };
        const { sizes, colors } = normalizeVariantsPayload(draft.sizes, draft.colors);
        const res = await productsApi.update(draft._id, {
          name: draft.name,
          subtitle: draft.subtitle,
          description: draft.description,
          category: draft.category,
          price: Number(draft.price),
          basePrice:
            draft.basePrice !== '' && draft.basePrice !== null && draft.basePrice !== undefined
              ? Number(draft.basePrice)
              : null,
          marginPercent: Number(draft.marginPercent ?? 20),
          gstPercent: Number(draft.gstPercent ?? 18),
          stock: Number(draft.stock),
          sizes,
          colors,
          accentColor: draft.accentColor,
          imageUrl: draft.imageUrl,
          backImageUrl: draft.backImageUrl || '',
          model3dUrl: draft.model3dUrl || '',
          isFeatured: Boolean(draft.isFeatured),
          isActive: Boolean(draft.isActive),
        });
        setPrevProductSnapshot(before);
        onProductSaved?.(res.product);
        setMsg('Product updated!');
      } else {
        const patch = {};
        if (target.section === 'hero') patch.heroHeading = draft.heroHeading;
        if (target.section === 'catalog') patch.catalogHeading = draft.catalogHeading;
        if (target.section === 'carousel') patch.carouselHeading = draft.carouselHeading;
        if (target.section === 'newsletter') {
          patch.newsletterHeading = draft.newsletterHeading;
        }
        if (target.section === 'bundle') {
          patch.bundleEnabled = Boolean(draft.bundleEnabled);
          patch.bundleTitle = draft.bundleTitle;
          patch.bundleSize = Number(draft.bundleSize || 3);
          patch.bundleDiscountAmount = Number(draft.bundleDiscountAmount || 0);
        }
        if (target.section === 'story') patch.storyChapters = draft.storyChapters;
        if (target.section === 'faqs') patch.faqs = draft.faqs;

        await updateSettingsSection(patch);
        setMsg('Section saved!');
      }
    } catch (err) {
      setError(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  function handleUndoDraft() {
    setMsg('');
    setError('');
    if (isProduct) {
      setDraft({ ...target.product });
    } else {
      setDraft({ ...settings });
    }
  }

  async function handleUndoSaved() {
    setSaving(true);
    setMsg('');
    setError('');
    try {
      if (isProduct && prevProductSnapshot) {
        const res = await productsApi.update(prevProductSnapshot._id, {
          name: prevProductSnapshot.name,
          subtitle: prevProductSnapshot.subtitle,
          description: prevProductSnapshot.description,
          category: prevProductSnapshot.category,
          price: Number(prevProductSnapshot.price),
          stock: Number(prevProductSnapshot.stock),
          accentColor: prevProductSnapshot.accentColor,
          imageUrl: prevProductSnapshot.imageUrl,
          isFeatured: Boolean(prevProductSnapshot.isFeatured),
          isActive: Boolean(prevProductSnapshot.isActive),
        });
        setDraft(res.product);
        onProductSaved?.(res.product);
        setPrevProductSnapshot(null);
        setMsg('Reverted last product update.');
      } else if (settingsKey) {
        const res = await undoSettingsSection(settingsKey);
        if (res?.settings) setDraft({ ...res.settings });
        setMsg('Reverted last saved section update.');
      }
    } catch (err) {
      setError(err.message || 'Could not undo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(e, onUrl) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploading(true);
    try {
      const isGlb = /\.(glb|gltf)$/i.test(file.name || '') || /gltf/i.test(file.type || '');
      if (isGlb && isProduct) {
        const up = await adminApi.uploadImage(file, 'models');
        setDraft((prev) => ({ ...prev, model3dUrl: up.url }));
        setDrawerMediaMode('glb');
        setMsg('Direct .glb 3D model attached!');
      } else {
        const processed = isProduct ? await removeImageBackground(file, 24) : file;
        const data = await adminApi.uploadImage(processed, isProduct ? 'products' : 'chapters');
        onUrl(data.url);
      }
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDrawerRemoveBgUrl() {
    const raw = String(draft.imageUrl || '').trim();
    if (!raw) return;
    setUploading(true);
    setError('');
    try {
      let source = resolveMediaUrl(raw);
      if (/^https?:\/\//i.test(raw)) {
        const proxied = await adminApi.fetchImageFromUrl(raw);
        source = proxied.dataUrl;
      }
      const cutout = await removeImageBackground(source, 24);
      const uploaded = await adminApi.uploadImage(cutout, 'products');
      setDraft((prev) => ({ ...prev, imageUrl: uploaded.url }));
    } catch (err) {
      setError(err.message || 'Could not remove background.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDrawerAutofill() {
    if (!draft.name?.trim()) return;
    setSaving(true);
    setError('');
    try {
      const { autofill } = await productsApi.autofill(draft.name.trim());
      setDraft((prev) => {
        const next = {
          ...prev,
          category: autofill.category || prev.category,
          subtitle: autofill.subtitle || prev.subtitle,
          description: autofill.description || prev.description,
          accentColor: autofill.accentColor || prev.accentColor,
          gstPercent: autofill.gstPercent ?? prev.gstPercent,
          marginPercent: autofill.marginPercent ?? prev.marginPercent,
        };
        if (next.basePrice && Number(next.basePrice) > 0) {
          const afterMargin = Number(next.basePrice) * (1 + Number(next.marginPercent || 0) / 100);
          next.price = Math.round(afterMargin * (1 + Number(next.gstPercent || 0) / 100));
        }
        return next;
      });
    } catch (err) {
      setError(err.message || 'Auto-fill failed.');
    } finally {
      setSaving(false);
    }
  }

  function updateDrawerPricing(field, value) {
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      const base = Number(next.basePrice);
      if (Number.isFinite(base) && base > 0) {
        const afterMargin = base * (1 + (Number(next.marginPercent) || 0) / 100);
        next.price = Math.round(afterMargin * (1 + (Number(next.gstPercent) || 0) / 100));
      }
      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-[#F5F0E8] text-[#141210] shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/10 px-6 py-4 bg-[#141210] text-white">
          <div>
            <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-[#FACC15]">
              ADMIN INLINE EDITOR
            </p>
            <h2 className="font-display text-2xl font-black uppercase">
              {isProduct ? `Edit: ${target.product.name}` : meta?.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 hover:bg-white/20 p-2 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {isProduct ? (
            <>
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="block font-bold uppercase text-black/60 mb-1">Name</label>
                  <input
                    value={draft.name || ''}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleDrawerAutofill}
                  className="inline-flex items-center gap-1 rounded-2xl bg-[#FACC15] text-[#141210] px-3.5 py-2.5 font-black uppercase cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto-Fill
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Category</label>
                  <input
                    value={draft.category || ''}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Accent Color</label>
                  <input
                    type="color"
                    value={draft.accentColor || '#B91C1C'}
                    onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                    className="h-10 w-full rounded-xl border border-black/15 bg-white cursor-pointer"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Original Price</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.basePrice ?? ''}
                    onChange={(e) => updateDrawerPricing('basePrice', e.target.value)}
                    className="w-full rounded-2xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Margin %</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.marginPercent ?? 20}
                    onChange={(e) => updateDrawerPricing('marginPercent', e.target.value)}
                    className="w-full rounded-2xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">GST %</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.gstPercent ?? 18}
                    onChange={(e) => updateDrawerPricing('gstPercent', e.target.value)}
                    className="w-full rounded-2xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Final Price</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.price ?? 0}
                    onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-mono-tabular font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.stock ?? 0}
                    onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <ProductVariantsEditor
                sizes={draft.sizes || []}
                colors={draft.colors || []}
                onChangeSizes={(nextSizes) => setDraft({ ...draft, sizes: nextSizes })}
                onChangeColors={(nextColors) => setDraft({ ...draft, colors: nextColors })}
                onSyncTotalStock={(synced) => setDraft({ ...draft, stock: synced })}
              />
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block font-bold uppercase text-black/60">
                    Media (Image or Direct .GLB)
                  </label>
                  <div className="inline-flex rounded-full bg-white p-0.5 border border-black/15">
                    <button
                      type="button"
                      onClick={() => setDrawerMediaMode('image')}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase cursor-pointer transition ${
                        drawerMediaMode === 'image'
                          ? 'bg-[#141210] text-white'
                          : 'text-black/60 hover:text-black'
                      }`}
                    >
                      Image
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerMediaMode('glb')}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase cursor-pointer transition ${
                        drawerMediaMode === 'glb'
                          ? 'bg-[#141210] text-white'
                          : 'text-black/60 hover:text-black'
                      }`}
                    >
                      <Box className="h-3 w-3" />
                      Direct .GLB
                    </button>
                  </div>
                </div>

                {drawerMediaMode === 'image' ? (
                  <div className="flex gap-2">
                    <input
                      value={draft.imageUrl || ''}
                      onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                      placeholder="Image URL..."
                      className="flex-1 rounded-2xl border border-black/15 bg-white px-3 py-2"
                    />
                    <button
                      type="button"
                      disabled={uploading || !draft.imageUrl}
                      onClick={handleDrawerRemoveBgUrl}
                      className="inline-flex items-center gap-1 rounded-2xl bg-amber-100 text-amber-950 px-2.5 py-2 font-bold uppercase cursor-pointer"
                      title="Remove background from URL"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                    </button>
                    <label className="inline-flex items-center gap-1 rounded-2xl bg-[#141210] text-white px-3 py-2 font-bold uppercase cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? '...' : 'Image'}
                      <input
                        type="file"
                        accept="image/*,.glb,.gltf"
                        onChange={(e) => handleUpload(e, (url) => setDraft({ ...draft, imageUrl: url }))}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-2 items-center">
                      <input
                        value={draft.model3dUrl || ''}
                        onChange={(e) => setDraft({ ...draft, model3dUrl: e.target.value })}
                        placeholder=".glb / .gltf URL..."
                        className="flex-1 rounded-2xl border border-black/15 bg-white px-3 py-2"
                      />
                      <label className="inline-flex items-center gap-1 rounded-2xl bg-[#141210] text-white px-3 py-2 font-bold uppercase cursor-pointer">
                        <Box className="h-3.5 w-3.5" />
                        {uploading ? '...' : 'Upload .GLB'}
                        <input
                          type="file"
                          accept=".glb,.gltf"
                          onChange={(e) => handleUpload(e, (url) => setDraft({ ...draft, model3dUrl: url }))}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      value={draft.imageUrl || ''}
                      onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                      placeholder="Optional Cover Thumbnail URL"
                      className="w-full rounded-2xl border border-black/15 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                )}

                {drawerMediaMode === 'image' && (
                  <div className="flex gap-2 items-center">
                    <input
                      value={draft.model3dUrl || ''}
                      onChange={(e) => setDraft({ ...draft, model3dUrl: e.target.value })}
                      placeholder="Optional .glb 3D Model URL"
                      className="flex-1 rounded-2xl border border-black/15 bg-white px-3 py-2"
                    />
                    <label className="inline-flex items-center gap-1 rounded-2xl bg-black/80 text-white px-3 py-2 font-bold uppercase cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      GLB
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        onChange={(e) => handleUpload(e, (url) => setDraft({ ...draft, model3dUrl: url }))}
                        className="hidden"
                      />
                    </label>
                    {has3dApiKey && (
                      <button
                        type="button"
                        disabled={saving || !draft.imageUrl}
                        onClick={async () => {
                          setSaving(true);
                          setError('');
                          setMsg('Generating real 3D .glb...');
                          try {
                            const res = await productsApi.generate3d({
                              productId: draft._id,
                              imageUrl: draft.imageUrl,
                            });
                            setDraft((prev) => ({ ...prev, model3dUrl: res.model3dUrl }));
                            if (res.product) onProductSaved?.(res.product);
                            setMsg(`3D .glb ready (${res.provider})!`);
                          } catch (err) {
                            setMsg('');
                            setError(err.message || 'Could not generate 3D model.');
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-2xl bg-[#FACC15] text-[#141210] px-3 py-2 font-black uppercase cursor-pointer"
                      >
                        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Box className="h-3.5 w-3.5" />}
                        3D .GLB
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="block font-bold uppercase text-black/60 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={draft.description || ''}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div className="flex gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.isFeatured)}
                    onChange={(e) => setDraft({ ...draft, isFeatured: e.target.checked })}
                  />
                  Hero Featured
                </label>
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.isActive)}
                    onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                  />
                  Active
                </label>
              </div>
            </>
          ) : target.section === 'hero' ? (
            <div>
              <label className="block font-bold uppercase text-black/60 mb-1">Hero Eyebrow Heading</label>
              <input
                value={draft.heroHeading || ''}
                onChange={(e) => setDraft({ ...draft, heroHeading: e.target.value })}
                className="w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm"
              />
            </div>
          ) : target.section === 'catalog' ? (
            <div>
              <label className="block font-bold uppercase text-black/60 mb-1">Catalog Heading</label>
              <input
                value={draft.catalogHeading || ''}
                onChange={(e) => setDraft({ ...draft, catalogHeading: e.target.value })}
                className="w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm"
              />
            </div>
          ) : target.section === 'carousel' ? (
            <div>
              <label className="block font-bold uppercase text-black/60 mb-1">Horizontal Carousel Heading</label>
              <input
                value={draft.carouselHeading || ''}
                onChange={(e) => setDraft({ ...draft, carouselHeading: e.target.value })}
                className="w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm"
              />
            </div>
          ) : target.section === 'newsletter' ? (
            <div>
              <label className="block font-bold uppercase text-black/60 mb-1">Newsletter Heading</label>
              <input
                value={draft.newsletterHeading || ''}
                onChange={(e) => setDraft({ ...draft, newsletterHeading: e.target.value })}
                className="w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm"
              />
            </div>
          ) : target.section === 'bundle' ? (
            <div className="space-y-3">
              <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.bundleEnabled)}
                  onChange={(e) => setDraft({ ...draft, bundleEnabled: e.target.checked })}
                />
                Enable Bundle Builder
              </label>
              <div>
                <label className="block font-bold uppercase text-black/60 mb-1">Bundle Headline</label>
                <input
                  value={draft.bundleTitle || ''}
                  onChange={(e) => setDraft({ ...draft, bundleTitle: e.target.value })}
                  className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Pack Size</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={draft.bundleSize ?? 3}
                    onChange={(e) => setDraft({ ...draft, bundleSize: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-black/60 mb-1">Discount Amount</label>
                  <input
                    type="number"
                    min="0"
                    value={draft.bundleDiscountAmount ?? 100}
                    onChange={(e) => setDraft({ ...draft, bundleDiscountAmount: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
              </div>
            </div>
          ) : target.section === 'story' ? (
            <div className="space-y-3">
              {(draft.storyChapters || []).map((chap, idx) => (
                <div key={idx} className="rounded-2xl bg-white border border-black/10 p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono-tabular font-bold">Chapter {chap.stepNumber}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          storyChapters: draft.storyChapters.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    value={chap.title || ''}
                    onChange={(e) => {
                      const next = [...draft.storyChapters];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDraft({ ...draft, storyChapters: next });
                    }}
                    placeholder="Title"
                    className="w-full rounded-xl border border-black/15 px-3 py-1.5 font-bold"
                  />
                  <textarea
                    rows={2}
                    value={chap.description || ''}
                    onChange={(e) => {
                      const next = [...draft.storyChapters];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setDraft({ ...draft, storyChapters: next });
                    }}
                    className="w-full rounded-xl border border-black/15 px-3 py-1.5"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const num = String((draft.storyChapters?.length || 0) + 1).padStart(2, '0');
                  setDraft({
                    ...draft,
                    storyChapters: [
                      ...(draft.storyChapters || []),
                      {
                        stepNumber: num,
                        eyebrow: `CHAPTER ${num}`,
                        title: 'NEW CHAPTER',
                        description: 'Story description',
                        accentColor: '#B91C1C',
                      },
                    ],
                  });
                }}
                className="inline-flex items-center gap-1 rounded-full bg-black text-white px-4 py-2 font-bold uppercase cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Chapter
              </button>
            </div>
          ) : target.section === 'faqs' ? (
            <div className="space-y-3">
              {(draft.faqs || []).map((faq, idx) => (
                <div key={idx} className="rounded-2xl bg-white border border-black/10 p-3.5 space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={faq.question || ''}
                      onChange={(e) => {
                        const next = [...draft.faqs];
                        next[idx] = { ...next[idx], question: e.target.value };
                        setDraft({ ...draft, faqs: next });
                      }}
                      className="flex-1 rounded-xl border border-black/15 px-3 py-1.5 font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          faqs: draft.faqs.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer || ''}
                    onChange={(e) => {
                      const next = [...draft.faqs];
                      next[idx] = { ...next[idx], answer: e.target.value };
                      setDraft({ ...draft, faqs: next });
                    }}
                    className="w-full rounded-xl border border-black/15 px-3 py-1.5"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    faqs: [...(draft.faqs || []), { question: 'New Question?', answer: 'Answer.' }],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-black text-white px-4 py-2 font-bold uppercase cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add FAQ
              </button>
            </div>
          ) : null}

          {msg && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 font-bold text-emerald-800">
              {msg}
            </div>
          )}
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-bold text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-black/10 bg-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndoDraft}
              className="inline-flex items-center gap-1 rounded-full border border-black/20 px-3.5 py-2 text-[11px] font-bold uppercase hover:bg-black/5 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Undo Edits
            </button>

            {(canUndoServer || Boolean(prevProductSnapshot)) && (
              <button
                type="button"
                disabled={saving}
                onClick={handleUndoSaved}
                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 text-amber-900 px-3.5 py-2 text-[11px] font-bold uppercase hover:bg-amber-100 cursor-pointer"
              >
                <History className="h-3 w-3" />
                Undo Last Update
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141210] text-white px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider hover:bg-[#15803D] transition cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save & Update'}
          </button>
        </div>
      </aside>
    </div>
  );
}
