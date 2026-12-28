import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DViewer } from '../common/Product3DViewer';

export function StoryShowcase({ products, onQuickEdit }) {
  const { settings } = useSettings();
  const chapters = settings.storyChapters?.length ? settings.storyChapters : [];
  const [stepIndex, setStepIndex] = useState(0);

  if (chapters.length === 0) return null;

  const current = chapters[stepIndex] || chapters[0];
  const linkedProduct =
    products.find((p) => p._id === current.productId) ||
    products[stepIndex % Math.max(1, products.length)] ||
    null;

  const displayImage = current.imageUrl || linkedProduct?.imageUrl || '';
  const accent = current.accentColor || linkedProduct?.accentColor || '#B91C1C';

  return (
    <section
      className="relative overflow-hidden py-20 sm:py-28 px-6 text-white transition-colors duration-700"
      style={{
        background: `radial-gradient(circle at 65% 50%, ${accent} 0%, #24060A 100%)`,
      }}
    >
      <div className="pointer-events-none absolute inset-0 hero-rings opacity-65" />

      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center select-none">
        <span className="font-display text-[15rem] sm:text-[24rem] font-black leading-none text-white/10">
          {current.stepNumber || String(stepIndex + 1).padStart(2, '0')}
        </span>
      </div>

      <div className="relative z-10 mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div>
          <div className="flex items-center gap-3 mb-3">
            <p className="font-mono-tabular text-xs uppercase tracking-[0.22em] text-[#FACC15]">
              {current.eyebrow || `CHAPTER ${current.stepNumber}`}
            </p>
            {onQuickEdit && (
              <AdminEditPill
                label="Edit Story"
                onClick={() => onQuickEdit({ type: 'section', section: 'story' })}
              />
            )}
          </div>
          <h2 className="font-display text-5xl sm:text-7xl font-black uppercase leading-[0.94] mb-5">
            {current.title}
          </h2>
          <p className="text-sm sm:text-base text-white/80 max-w-md leading-relaxed mb-8">
            {current.description}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStepIndex((i) => (i - 1 + chapters.length) % chapters.length)}
              aria-label="Previous chapter"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              {chapters.map((chap, idx) => (
                <button
                  key={`${chap.stepNumber}-${idx}`}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === stepIndex ? 'w-10 bg-[#FACC15]' : 'w-2.5 bg-white/30 hover:bg-white/60'
                  }`}
                  aria-label={`Chapter ${idx + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStepIndex((i) => (i + 1) % chapters.length)}
              aria-label="Next chapter"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 3D Volumetric Product Visual */}
        <div className="flex items-center justify-center min-h-[280px] sm:min-h-[360px]">
          {displayImage || linkedProduct?.model3dUrl ? (
            <div className="w-72 h-72 sm:w-96 sm:h-96">
              <Product3DViewer
                imageUrl={displayImage}
                backImageUrl={linkedProduct?.backImageUrl}
                model3dUrl={linkedProduct?.model3dUrl}
                model3dStatus={linkedProduct?.model3dStatus}
                accentColor={accent}
                spinning
                interactive
              />
            </div>
          ) : (
            <div className="rounded-3xl border border-white/20 bg-white/10 px-8 py-12 text-center backdrop-blur">
              <p className="font-display text-3xl font-black uppercase">
                {current.stepNumber} · {current.title}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
