import { ArrowRight, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { adminApi, resolveMediaUrl } from '../../services/api';
import { AdminEditPill } from '../admin/AdminQuickEditDrawer';
import { Product3DStage } from '../common/Product3DStage';

export function FaqSection({ onQuickEdit }) {
  const { settings } = useSettings();
  const faqs = settings.faqs?.length ? settings.faqs : [];
  const [openIdx, setOpenIdx] = useState(0);

  if (faqs.length === 0) return null;

  return (
    <section
      id="faq-section"
      className="bg-[#F5F0E8] text-[#141210] py-20 px-4 sm:px-8 border-t border-black/10"
    >
      <div className="mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-5">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="font-display text-7xl sm:text-8xl font-black uppercase leading-none">
              Q&amp;A
            </h2>
            {onQuickEdit && (
              <AdminEditPill
                label="Edit Q&A"
                onClick={() => onQuickEdit({ type: 'section', section: 'faqs' })}
              />
            )}
          </div>
          <p className="text-xs sm:text-sm text-black/60 mt-2 max-w-xs">
            Everything you need to know about ordering, UPI &amp; COD payments, and live tracking.
          </p>
        </div>

        <div className="md:col-span-7 divide-y divide-black/15 border-y border-black/15">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={`${faq.question}-${idx}`} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold">{faq.question}</span>
                  <span className="shrink-0 rounded-full bg-black/5 p-1.5">
                    {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs sm:text-sm text-black/70 leading-relaxed pr-8">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FooterNewsletter({ products = [], onQuickEdit }) {
  const { settings } = useSettings();
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const heroImage =
    products.find((p) => p.isFeatured)?.imageUrl || products[0]?.imageUrl || '';

  async function handleSubscribe(e) {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const data = await adminApi.subscribeNewsletter(email.trim());
      setStatusMsg(data.message || 'Subscribed!');
      setEmail('');
    } catch (err) {
      setErrorMsg(err.message || 'Could not subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer
      className="relative overflow-hidden text-white pt-20 pb-12 px-4 sm:px-8"
      style={{
        background: 'radial-gradient(circle at 25% 20%, #991B1B 0%, #3F070C 52%, #120405 100%)',
      }}
    >
      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center pb-16 border-b border-white/15">
          <div className="md:col-span-7">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              {onQuickEdit && (
                <AdminEditPill
                  label="Edit Newsletter"
                  onClick={() => onQuickEdit({ type: 'section', section: 'newsletter' })}
                />
              )}
            </div>
            <h2 className="font-display text-5xl sm:text-7xl font-black uppercase leading-[0.9] mb-5">
              {settings.newsletterHeading || 'FIRST DIBS ON NEW DROPS'}
            </h2>
            <p className="text-xs sm:text-sm text-white/70 max-w-md mb-6">
              Early access to restocks, limited drops, and custom bundle offers. Zero spam.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="flex items-center max-w-md rounded-full bg-white/10 border border-white/20 p-1.5 backdrop-blur"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 bg-transparent px-4 py-2 text-sm text-white placeholder:text-white/45 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe to newsletter"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141210] hover:bg-[#FACC15] transition cursor-pointer disabled:opacity-50"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {statusMsg && <p className="mt-2.5 text-xs font-semibold text-[#FACC15]">{statusMsg}</p>}
            {errorMsg && <p className="mt-2.5 text-xs font-semibold text-red-300">{errorMsg}</p>}
          </div>

          <div className="md:col-span-5 flex justify-center">
            {heroImage && (
              <Product3DStage maxTilt={16} elevateZ={32} glare={false} className="h-60 w-60">
                <img
                  src={resolveMediaUrl(heroImage)}
                  alt={settings.storeName}
                  className="max-h-56 object-contain animate-float-product drop-shadow-[0_24px_30px_rgba(0,0,0,0.65)]"
                />
              </Product3DStage>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 py-12 text-xs">
          <div className="col-span-2 sm:col-span-1">
            <span className="inline-flex items-center rounded-full bg-[#FACC15] text-[#141210] px-4 py-1.5 font-display text-lg font-black uppercase">
              {settings.storeName}
            </span>
            <p className="mt-3 text-white/60 leading-relaxed">{settings.tagline}</p>
          </div>

          <div>
            <p className="font-mono-tabular uppercase tracking-widest text-white/45 mb-3">
              Explore
            </p>
            <ul className="space-y-2 text-white/80">
              <li>
                <a href="/#shop-grid" className="hover:text-[#FACC15]">
                  Product Catalog
                </a>
              </li>
              <li>
                <a href="/#bundle-builder" className="hover:text-[#FACC15]">
                  Bundle Builder
                </a>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-[#FACC15]">
                  Wishlist
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono-tabular uppercase tracking-widest text-white/45 mb-3">
              Orders &amp; Help
            </p>
            <ul className="space-y-2 text-white/80">
              <li>
                <Link to="/track" className="hover:text-[#FACC15]">
                  Track Order
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-[#FACC15]">
                  My Orders
                </Link>
              </li>
              <li>
                <a href="/#faq-section" className="hover:text-[#FACC15]">
                  Q&amp;A
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono-tabular uppercase tracking-widest text-white/45 mb-3">
              Account
            </p>
            <ul className="space-y-2 text-white/80">
              <li>
                <Link to="/login" className="hover:text-[#FACC15]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#FACC15]">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#FACC15]">
                  Shopping Bag
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/50">
          <span>
            © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
          </span>
          <span className="font-mono-tabular uppercase">
            {settings.currencyCode} ({settings.currencySymbol}) · COD &amp; UPI Verified
          </span>
        </div>
      </div>

      <div className="pointer-events-none select-none text-center mt-4 overflow-hidden">
        <span className="font-display text-[6rem] sm:text-[11rem] font-black uppercase leading-none text-white/[0.04] tracking-tight">
          {settings.storeName}
        </span>
      </div>
    </footer>
  );
}
