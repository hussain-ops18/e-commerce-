import { ArrowRight, Check, Clock, Copy, Sparkles, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { resolveMediaUrl } from '../../services/api';
import { Product3DStage } from '../common/Product3DStage';

const PRESET_STYLE = {
  crimson_drop: {
    card: 'bg-gradient-to-br from-[#8B0E1A] via-[#3A070D] to-[#140406] border-white/20 text-white',
    badge: 'bg-[#FACC15] text-[#141210]',
    cta: 'bg-white text-[#141210] hover:bg-[#FACC15]',
  },
  aurora_glass: {
    card: 'bg-gradient-to-br from-[#1E1B4B] via-[#0B101E] to-[#082F49] border-indigo-400/30 text-white',
    badge: 'bg-cyan-400 text-[#060913]',
    cta: 'bg-indigo-500 text-white hover:bg-cyan-400 hover:text-[#060913]',
  },
  gold_flash: {
    card: 'bg-gradient-to-br from-[#FACC15] via-[#F59E0B] to-[#D97706] border-black/15 text-[#141210]',
    badge: 'bg-[#141210] text-[#FACC15]',
    cta: 'bg-[#141210] text-white hover:bg-white hover:text-[#141210]',
  },
  neon_cyber: {
    card: 'bg-gradient-to-br from-[#4C1D95] via-[#1E1B4B] to-[#0F172A] border-fuchsia-400/35 text-white',
    badge: 'bg-fuchsia-400 text-[#141210]',
    cta: 'bg-fuchsia-400 text-[#141210] hover:bg-white',
  },
};

function formatCountdown(endsAt, nowMs) {
  if (!endsAt) return '';
  const diff = Math.max(0, new Date(endsAt).getTime() - nowMs);
  if (diff <= 0) return 'Ending soon';
  const days = Math.floor(diff / 86400000);
  const hrs = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

function formatPromoOfferPill(promo, currencySymbol = '₹') {
  if (!promo || promo.discountType === 'none' || !promo.discountValue) return '';
  if (promo.discountType === 'percent') return `${promo.discountValue}% OFF`;
  return `${currencySymbol}${promo.discountValue} OFF`;
}

/**
 * Reusable single Bento / Spotlight Promotion Card (shared by Storefront & Admin Preview).
 */
export function PromotionCardPreview({ promo, currencySymbol = '₹', onNavigate }) {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    if (!promo?.endsAt) return undefined;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [promo?.endsAt]);

  if (!promo) return null;

  const preset = PRESET_STYLE[promo.stylePreset] || PRESET_STYLE.crimson_drop;
  const offerPill = formatPromoOfferPill(promo, currencySymbol);
  const countdown = promo.endsAt ? formatCountdown(promo.endsAt, nowMs) : '';
  const isSpotlight = promo.type === 'spotlight_banner';

  function handleCopyCode(e) {
    e.stopPropagation();
    if (!promo.code) return;
    navigator.clipboard?.writeText(promo.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Product3DStage
      maxTilt={8}
      elevateZ={20}
      glare
      className={isSpotlight ? 'md:col-span-2' : ''}
    >
      <div
        style={
          promo.accentColor && promo.stylePreset === 'crimson_drop'
            ? {
                background: `radial-gradient(circle at 85% 20%, ${promo.accentColor}dd 0%, #160608 75%)`,
              }
            : undefined
        }
        className={`relative h-full overflow-hidden rounded-[28px] border p-6 sm:p-7 shadow-2xl flex flex-col justify-between gap-5 ${preset.card}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest ${preset.badge}`}
            >
              <Sparkles className="h-3 w-3" />
              {promo.badgeText || 'LIMITED DROP'}
            </span>
            {offerPill && (
              <span className="rounded-full bg-black/30 border border-white/20 px-3 py-1 font-mono-tabular text-[10px] font-black uppercase text-white">
                {offerPill}
              </span>
            )}
          </div>

          {countdown && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 px-3 py-1 font-mono-tabular text-[11px] font-bold text-[#FACC15]">
              <Clock className="h-3 w-3" />
              {countdown}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className={promo.mediaUrl ? 'sm:col-span-8 space-y-2' : 'sm:col-span-12 space-y-2'}>
            <h3 className="font-display text-3xl sm:text-4xl font-black uppercase leading-[0.94]">
              {promo.title}
            </h3>
            {promo.subtitle && (
              <p className="text-sm font-bold opacity-90">{promo.subtitle}</p>
            )}
            {promo.description && (
              <p className="text-xs opacity-80 leading-relaxed max-w-xl">
                {promo.description}
              </p>
            )}
          </div>

          {promo.mediaUrl && (
            <div className="sm:col-span-4 h-32 flex items-center justify-center">
              <img
                src={resolveMediaUrl(promo.mediaUrl)}
                alt={promo.title}
                className="max-h-full max-w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.45)]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
          <div className="flex flex-wrap items-center gap-2">
            {promo.code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/35 hover:bg-black/55 border border-dashed border-white/40 px-3.5 py-1.5 font-mono-tabular text-[11px] font-black uppercase text-white cursor-pointer transition"
              >
                <Tag className="h-3 w-3 text-[#FACC15]" />
                {promo.code}
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-300" />
                ) : (
                  <Copy className="h-3 w-3 opacity-75" />
                )}
                {copied && <span className="text-[10px] text-emerald-300">Copied</span>}
              </button>
            )}
            {promo.minOrderAmount > 0 && (
              <span className="font-mono-tabular text-[10px] opacity-75">
                Min order {currencySymbol}
                {promo.minOrderAmount}
              </span>
            )}
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(promo.ctaLink || '/#shop-grid')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-black uppercase tracking-wider shadow-lg transition cursor-pointer ${preset.cta}`}
            >
              {promo.ctaLabel || 'Shop Offer'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </Product3DStage>
  );
}

/**
 * Storefront Kinetic Ticker Banner + Holographic Bento Ads & Offers Section.
 * Renders cleanly ONLY when Admin has published active promotions.
 */
export function PromotionsShowcase({ promotions = [] }) {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [copiedCode, setCopiedCode] = useState('');

  if (!Array.isArray(promotions) || promotions.length === 0) return null;

  const tickers = promotions.filter((p) => p.type === 'ticker_banner');
  const cards = promotions.filter((p) => p.type !== 'ticker_banner');
  const sym = settings.currencySymbol || '₹';

  function handleCtaNavigate(link) {
    if (!link) return;
    if (link.startsWith('/#')) {
      const id = link.slice(2);
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    } else if (link.startsWith('#')) {
      document.getElementById(link.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(link);
    }
  }

  function handleTickerCopy(code) {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  }

  return (
    <div id="promotions-showcase">
      {tickers.length > 0 && (
        <div className="bg-[#141210] text-white border-y border-white/10 py-3 px-4 overflow-hidden">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-center gap-4 text-xs">
            {tickers.map((t) => {
              const offer = formatPromoOfferPill(t, sym);
              return (
                <div key={t._id} className="inline-flex flex-wrap items-center justify-center gap-2.5">
                  <span className="rounded-full bg-[#FACC15] text-[#141210] px-2.5 py-0.5 text-[10px] font-black uppercase">
                    {t.badgeText || 'OFFER'}
                  </span>
                  <span className="font-bold tracking-wide">{t.title}</span>
                  {offer && <span className="font-mono-tabular text-[#FACC15] font-bold">· {offer}</span>}
                  {t.code && (
                    <button
                      type="button"
                      onClick={() => handleTickerCopy(t.code)}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 border border-dashed border-white/30 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase cursor-pointer transition"
                    >
                      {t.code}
                      {copiedCode === t.code ? (
                        <Check className="h-3 w-3 text-emerald-300" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-75" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {cards.length > 0 && (
        <section className="bg-[#141210] text-white py-16 px-4 sm:px-8 border-b border-white/10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#FACC15]">
                  CURATED DEALS &amp; FLASH OFFERS
                </p>
                <h2 className="font-display text-4xl sm:text-6xl font-black uppercase leading-[0.92]">
                  Active Drops &amp; Promos
                </h2>
              </div>
              <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-white/60">
                Tap code to copy · Apply at checkout
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {cards.map((promo) => (
                <PromotionCardPreview
                  key={promo._id}
                  promo={promo}
                  currencySymbol={sym}
                  onNavigate={handleCtaNavigate}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
