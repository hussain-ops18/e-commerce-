import { History, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminSecurityPanel } from '../../components/admin/AdminSecurityPanel';
import { UpiQrCard } from '../../components/common/UpiQrCard';
import { useSettings } from '../../context/SettingsContext';
import { adminApi } from '../../services/api';

const SECTION_FIELDS = {
  brand: [
    'storeName',
    'tagline',
    'logoUrl',
    'currencyCode',
    'currencySymbol',
    'shippingFee',
    'freeShippingThreshold',
  ],
  payment: [
    'enableCOD',
    'enableUPI',
    'upiId',
    'upiMerchantName',
    'upiPayUrl',
    'upiQrMode',
    'upiQrCodeUrl',
  ],
  headings: ['heroHeading', 'catalogHeading', 'carouselHeading', 'newsletterHeading'],
  bundle: ['bundleEnabled', 'bundleTitle', 'bundleSize', 'bundleDiscountAmount'],
  story: ['storyChapters'],
  faqs: ['faqs'],
  ai3d: ['ai3dProvider'],
};

function isSectionDirty(sectionKey, form, saved) {
  return SECTION_FIELDS[sectionKey].some(
    (field) => JSON.stringify(form[field]) !== JSON.stringify(saved[field])
  );
}

function AdminSectionCard({
  title,
  sectionKey,
  dirty,
  canUndoServer,
  savingSection,
  savedBanner,
  onSave,
  onUndoDraft,
  onUndoServer,
  actionExtra,
  children,
}) {
  const isBusy = savingSection === sectionKey;

  return (
    <section className="admin-section-card rounded-2xl border p-6 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-extrabold tracking-tight text-white">{title}</h2>
          {dirty ? (
            <span className="rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase">
              Unsaved Edits
            </span>
          ) : savedBanner === sectionKey ? (
            <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase">
              Saved
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actionExtra}

          {dirty && (
            <button
              type="button"
              onClick={() => onUndoDraft(sectionKey)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-bold uppercase text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Undo Edits
            </button>
          )}

          {canUndoServer && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onUndoServer(sectionKey)}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-400/15 text-amber-200 px-3.5 py-1.5 text-[11px] font-bold uppercase hover:bg-amber-400/25 cursor-pointer disabled:opacity-50"
            >
              <History className="h-3 w-3" />
              Undo Last Update
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSave(sectionKey)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider hover:from-emerald-500 hover:to-emerald-500 transition cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3 w-3" />
            {isBusy ? 'Saving...' : 'Save Section'}
          </button>
        </div>
      </div>

      {children}
    </section>
  );
}

export function AdminSettingsPage() {
  const {
    settings,
    canUndoSections,
    ai3dConfigured,
    refreshAdminSettings,
    updateSettingsSection,
    undoSettingsSection,
  } = useSettings();

  const [form, setForm] = useState(settings);
  const [savingSection, setSavingSection] = useState('');
  const [savedBanner, setSavedBanner] = useState('');
  const [uploadingField, setUploadingField] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    refreshAdminSettings();
  }, [refreshAdminSettings]);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  async function handleImageUpload(field, folder, e, chapterIndex = null) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(chapterIndex !== null ? `chapter-${chapterIndex}` : field);
    setError('');
    try {
      const data = await adminApi.uploadImage(file, folder);
      if (chapterIndex !== null) {
        updateChapter(chapterIndex, 'imageUrl', data.url);
      } else {
        setForm((prev) => ({ ...prev, [field]: data.url }));
      }
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploadingField('');
    }
  }

  async function saveSection(sectionKey) {
    setSavingSection(sectionKey);
    setError('');
    setSavedBanner('');
    try {
      const patch = {};
      for (const field of SECTION_FIELDS[sectionKey]) {
        patch[field] = form[field];
      }
      if (sectionKey === 'brand') {
        patch.shippingFee = Number(form.shippingFee || 0);
        patch.freeShippingThreshold = Number(form.freeShippingThreshold || 0);
      }
      if (sectionKey === 'bundle') {
        patch.bundleSize = Number(form.bundleSize || 3);
        patch.bundleDiscountAmount = Number(form.bundleDiscountAmount || 0);
      }

      await updateSettingsSection(patch);
      setSavedBanner(sectionKey);
      setTimeout(() => setSavedBanner(''), 2500);
    } catch (err) {
      setError(err.message || 'Could not save section.');
    } finally {
      setSavingSection('');
    }
  }

  function undoDraftSection(sectionKey) {
    setForm((prev) => {
      const next = { ...prev };
      for (const field of SECTION_FIELDS[sectionKey]) {
        next[field] = settings[field];
      }
      return next;
    });
  }

  async function undoSavedSection(sectionKey) {
    setSavingSection(sectionKey);
    setError('');
    try {
      await undoSettingsSection(sectionKey);
      setSavedBanner(sectionKey);
      setTimeout(() => setSavedBanner(''), 2500);
    } catch (err) {
      setError(err.message || 'Could not undo last update.');
    } finally {
      setSavingSection('');
    }
  }

  function updateChapter(idx, key, val) {
    const next = [...(form.storyChapters || [])];
    next[idx] = { ...next[idx], [key]: val };
    setForm((prev) => ({ ...prev, storyChapters: next }));
  }

  function addChapter() {
    const nextNum = String((form.storyChapters?.length || 0) + 1).padStart(2, '0');
    setForm((prev) => ({
      ...prev,
      storyChapters: [
        ...(prev.storyChapters || []),
        {
          stepNumber: nextNum,
          eyebrow: `CHAPTER ${nextNum}`,
          title: 'NEW CHAPTER',
          description: 'Describe your craftsmanship or store promise.',
          accentColor: '#B91C1C',
          imageUrl: '',
        },
      ],
    }));
  }

  function removeChapter(idx) {
    setForm((prev) => ({
      ...prev,
      storyChapters: (prev.storyChapters || []).filter((_, i) => i !== idx),
    }));
  }

  function updateFaq(idx, key, val) {
    const next = [...(form.faqs || [])];
    next[idx] = { ...next[idx], [key]: val };
    setForm((prev) => ({ ...prev, faqs: next }));
  }

  function addFaq() {
    setForm((prev) => ({
      ...prev,
      faqs: [
        ...(prev.faqs || []),
        {
          question: 'New Question?',
          answer: 'Helpful answer for customers.',
          order: (prev.faqs?.length || 0) + 1,
        },
      ],
    }));
  }

  function removeFaq(idx) {
    setForm((prev) => ({
      ...prev,
      faqs: (prev.faqs || []).filter((_, i) => i !== idx),
    }));
  }

  return (
    <div className="admin-aurora-settings space-y-6 text-xs">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Store &amp; UPI Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Per-section edit, save &amp; undo history across brand, UPI QR, headings, stories &amp; AI 3D keys
        </p>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 font-bold text-rose-200">
          {error}
        </div>
      )}

      {/* 1. Brand & Currency */}
      <AdminSectionCard
        title="Brand, Currency & Shipping"
        sectionKey="brand"
        dirty={isSectionDirty('brand', form, settings)}
        canUndoServer={canUndoSections.includes('brand')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Store Name</label>
            <input
              value={form.storeName || ''}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Tagline</label>
            <input
              value={form.tagline || ''}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <div className="flex-1 w-full">
            <label className="block font-bold uppercase text-black/60 mb-1">
              Store Logo (URL or Upload)
            </label>
            <input
              value={form.logoUrl || ''}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
              placeholder="Optional logo URL"
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-2xl bg-[#141210] text-white px-4 py-2.5 font-bold uppercase cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {uploadingField === 'logoUrl' ? 'Uploading...' : 'Upload Logo'}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload('logoUrl', 'brand', e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Currency Code</label>
            <input
              value={form.currencyCode || 'INR'}
              onChange={(e) => setForm({ ...form, currencyCode: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular uppercase"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Symbol</label>
            <input
              value={form.currencySymbol || '₹'}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Shipping Fee</label>
            <input
              type="number"
              min="0"
              value={form.shippingFee ?? 49}
              onChange={(e) => setForm({ ...form, shippingFee: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Free Shipping Over
            </label>
            <input
              type="number"
              min="0"
              value={form.freeShippingThreshold ?? 499}
              onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </AdminSectionCard>

      {/* 2. Payment & Auto-Generated / Uploaded UPI QR */}
      <AdminSectionCard
        title="COD & UPI QR Payment"
        sectionKey="payment"
        dirty={isSectionDirty('payment', form, settings)}
        canUndoServer={canUndoSections.includes('payment')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
      >
        <div className="flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.enableCOD)}
              onChange={(e) => setForm({ ...form, enableCOD: e.target.checked })}
            />
            Enable Cash on Delivery (COD)
          </label>
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.enableUPI)}
              onChange={(e) => setForm({ ...form, enableUPI: e.target.checked })}
            />
            Enable UPI Payment
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Your UPI ID</label>
            <input
              value={form.upiId || ''}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="e.g. yourname@okicici"
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Merchant / Display Name
            </label>
            <input
              value={form.upiMerchantName || ''}
              onChange={(e) => setForm({ ...form, upiMerchantName: e.target.value })}
              placeholder={form.storeName}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block font-bold uppercase text-black/60 mb-1">
            Custom UPI Payment URL (optional — auto-built from UPI ID if left blank)
          </label>
          <input
            value={form.upiPayUrl || ''}
            onChange={(e) => setForm({ ...form, upiPayUrl: e.target.value })}
            placeholder="upi://pay?pa=yourname@okicici&pn=YourStore&cu=INR"
            className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
          />
        </div>

        {/* QR Mode Toggle: Auto-Generate vs Upload */}
        <div className="rounded-2xl bg-[#F5F0E8] border border-black/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold uppercase text-black/70">Checkout QR Display Mode</span>
            <div className="inline-flex rounded-full bg-white border border-black/10 p-1">
              <button
                type="button"
                onClick={() => setForm({ ...form, upiQrMode: 'auto' })}
                className={`rounded-full px-4 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  (form.upiQrMode || 'auto') === 'auto'
                    ? 'bg-[#141210] text-white'
                    : 'text-black/65'
                }`}
              >
                Auto-Generate QR
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, upiQrMode: 'upload' })}
                className={`rounded-full px-4 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  form.upiQrMode === 'upload'
                    ? 'bg-[#141210] text-white'
                    : 'text-black/65'
                }`}
              >
                Uploaded QR Image
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={form.upiQrCodeUrl || ''}
              onChange={(e) => setForm({ ...form, upiQrCodeUrl: e.target.value })}
              placeholder="Custom QR Image URL or upload below..."
              className="flex-1 rounded-xl border border-black/15 bg-white px-4 py-2 text-xs"
            />
            <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141210] text-white px-4 py-2 font-bold uppercase cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploadingField === 'upiQrCodeUrl' ? 'Uploading...' : 'Upload QR Image'}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageUpload('upiQrCodeUrl', 'upi-qr', e)}
                className="hidden"
              />
            </label>
          </div>

          {/* Live Theme-Matched UPI QR Preview */}
          <UpiQrCard
            upiId={form.upiId}
            upiPayUrl={form.upiPayUrl}
            upiQrCodeUrl={form.upiQrCodeUrl}
            upiQrMode={form.upiQrMode || 'auto'}
            merchantName={form.upiMerchantName}
            storeName={form.storeName}
            currencyCode={form.currencyCode}
            currencySymbol={form.currencySymbol}
            allowDownload
          />
        </div>
      </AdminSectionCard>

      {/* 3. Storefront Headings */}
      <AdminSectionCard
        title="Storefront Section Headings"
        sectionKey="headings"
        dirty={isSectionDirty('headings', form, settings)}
        canUndoServer={canUndoSections.includes('headings')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Hero Eyebrow</label>
            <input
              value={form.heroHeading || ''}
              onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Catalog Heading</label>
            <input
              value={form.catalogHeading || ''}
              onChange={(e) => setForm({ ...form, catalogHeading: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Horizontal Picker Heading
            </label>
            <input
              value={form.carouselHeading || ''}
              onChange={(e) => setForm({ ...form, carouselHeading: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Newsletter Heading
            </label>
            <input
              value={form.newsletterHeading || ''}
              onChange={(e) => setForm({ ...form, newsletterHeading: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
        </div>
      </AdminSectionCard>

      {/* 4. Bundle Builder Rules */}
      <AdminSectionCard
        title="3-Pack Bundle Builder"
        sectionKey="bundle"
        dirty={isSectionDirty('bundle', form, settings)}
        canUndoServer={canUndoSections.includes('bundle')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
      >
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(form.bundleEnabled)}
            onChange={(e) => setForm({ ...form, bundleEnabled: e.target.checked })}
          />
          Enable Interactive Bundle Builder on Storefront
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Bundle Headline</label>
            <input
              value={form.bundleTitle || ''}
              onChange={(e) => setForm({ ...form, bundleTitle: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">Items per Pack</label>
            <input
              type="number"
              min="2"
              max="10"
              value={form.bundleSize ?? 3}
              onChange={(e) => setForm({ ...form, bundleSize: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Bundle Discount ({form.currencySymbol || '₹'})
            </label>
            <input
              type="number"
              min="0"
              value={form.bundleDiscountAmount ?? 100}
              onChange={(e) => setForm({ ...form, bundleDiscountAmount: e.target.value })}
              className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </AdminSectionCard>

      {/* 5. Story Chapters */}
      <AdminSectionCard
        title="Story Chapters"
        sectionKey="story"
        dirty={isSectionDirty('story', form, settings)}
        canUndoServer={canUndoSections.includes('story')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
        actionExtra={
          <button
            type="button"
            onClick={addChapter}
            className="inline-flex items-center gap-1 rounded-full bg-black/5 hover:bg-black/10 px-3.5 py-1.5 font-bold uppercase cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Chapter
          </button>
        }
      >
        <div className="space-y-4">
          {(form.storyChapters || []).map((chap, idx) => (
            <div key={idx} className="rounded-2xl bg-[#F5F0E8] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-black">Chapter {chap.stepNumber}</span>
                <button
                  type="button"
                  onClick={() => removeChapter(idx)}
                  className="text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={chap.stepNumber || ''}
                  onChange={(e) => updateChapter(idx, 'stepNumber', e.target.value)}
                  placeholder="01"
                  className="rounded-xl border border-black/15 bg-white px-3 py-2"
                />
                <input
                  value={chap.eyebrow || ''}
                  onChange={(e) => updateChapter(idx, 'eyebrow', e.target.value)}
                  placeholder="Eyebrow"
                  className="rounded-xl border border-black/15 bg-white px-3 py-2"
                />
                <input
                  value={chap.title || ''}
                  onChange={(e) => updateChapter(idx, 'title', e.target.value)}
                  placeholder="Title"
                  className="rounded-xl border border-black/15 bg-white px-3 py-2"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 items-center">
                <input
                  value={chap.imageUrl || ''}
                  onChange={(e) => updateChapter(idx, 'imageUrl', e.target.value)}
                  placeholder="Optional chapter image URL"
                  className="flex-1 w-full rounded-xl border border-black/15 bg-white px-3 py-2"
                />
                <input
                  type="color"
                  value={chap.accentColor || '#B91C1C'}
                  onChange={(e) => updateChapter(idx, 'accentColor', e.target.value)}
                  className="h-9 w-12 rounded-lg border border-black/15 cursor-pointer"
                />
                <label className="inline-flex items-center gap-1 rounded-xl bg-[#141210] text-white px-3 py-2 font-bold uppercase cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === `chapter-${idx}` ? 'Uploading...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload('imageUrl', 'chapters', e, idx)}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={chap.description || ''}
                onChange={(e) => updateChapter(idx, 'description', e.target.value)}
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2"
              />
            </div>
          ))}
        </div>
      </AdminSectionCard>

      {/* 6. Q&A Accordion */}
      <AdminSectionCard
        title="Storefront Q&A"
        sectionKey="faqs"
        dirty={isSectionDirty('faqs', form, settings)}
        canUndoServer={canUndoSections.includes('faqs')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
        actionExtra={
          <button
            type="button"
            onClick={addFaq}
            className="inline-flex items-center gap-1 rounded-full bg-black/5 hover:bg-black/10 px-3.5 py-1.5 font-bold uppercase cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add FAQ
          </button>
        }
      >
        <div className="space-y-3">
          {(form.faqs || []).map((faq, idx) => (
            <div key={idx} className="rounded-2xl bg-[#F5F0E8] p-4 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={faq.question || ''}
                  onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                  placeholder="Question"
                  className="flex-1 rounded-xl border border-black/15 bg-white px-3 py-2 font-bold"
                />
                <button
                  type="button"
                  onClick={() => removeFaq(idx)}
                  className="text-red-700 p-2 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={2}
                value={faq.answer || ''}
                onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                placeholder="Answer"
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2"
              />
            </div>
          ))}
        </div>
      </AdminSectionCard>

      {/* 7. AI Image-to-3D (.glb) Provider Settings */}
      <AdminSectionCard
        title="AI Image-to-3D (.glb) Engine"
        sectionKey="ai3d"
        dirty={isSectionDirty('ai3d', form, settings)}
        canUndoServer={canUndoSections.includes('ai3d')}
        savingSection={savingSection}
        savedBanner={savedBanner}
        onSave={saveSection}
        onUndoDraft={undoDraftSection}
        onUndoServer={undoSavedSection}
      >
        <p className="text-black/65">
          Products showcase your lossless cutout cleanly by default with zero queue waits. API credentials are locked exclusively to server environment variables (<code>server/.env</code>) and are never accepted or displayed in browser code.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block font-bold uppercase text-black/60 mb-1">
              Preferred 3D Provider
            </label>
            <select
              value={form.ai3dProvider || 'auto'}
              onChange={(e) => setForm({ ...form, ai3dProvider: e.target.value })}
              className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-bold"
            >
              <option value="auto">Auto (Tripo3D first, then Meshy)</option>
              <option value="tripo">Tripo3D Engine</option>
              <option value="meshy">Meshy Engine</option>
            </select>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#070B16]/75 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Tripo3D Server Env
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                ai3dConfigured?.tripoApiKey
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-white/10 text-slate-400 border border-white/10'
              }`}
            >
              {ai3dConfigured?.tripoApiKey ? 'Configured' : 'Not Set'}
            </span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#070B16]/75 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Meshy Server Env
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                ai3dConfigured?.meshyApiKey
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-white/10 text-slate-400 border border-white/10'
              }`}
            >
              {ai3dConfigured?.meshyApiKey ? 'Configured' : 'Not Set'}
            </span>
          </div>
        </div>
      </AdminSectionCard>

      {/* 8. Security Vault & Audit Trail */}
      <AdminSecurityPanel />
    </div>
  );
}
