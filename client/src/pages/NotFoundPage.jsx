import { ArrowLeft, Compass, ShoppingBag, Truck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Product3DStage } from '../components/common/Product3DStage';

/**
 * Dedicated 2027-style Editorial Kinetic 404 Page matching the locked storefront palette.
 */
export function NotFoundPage() {
  const location = useLocation();

  return (
    <section
      style={{
        background: 'radial-gradient(circle at 50% 42%, #8B0E1A 0%, #2D060B 62%, #140406 100%)',
      }}
      className="relative min-h-screen overflow-hidden text-white flex items-center justify-center px-4 pt-28 pb-16"
    >
      <div className="pointer-events-none absolute inset-0 hero-rings opacity-80" />

      <div className="relative z-10 mx-auto max-w-2xl w-full text-center space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 backdrop-blur-md px-4 py-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#FACC15]">
          <Compass className="h-3.5 w-3.5" />
          ROUTE NOT FOUND · OFF THE DROP GRID
        </div>

        <Product3DStage maxTilt={14} elevateZ={32} glare className="py-4">
          <div className="rounded-[36px] bg-white/10 backdrop-blur-2xl border border-white/25 px-8 py-10 shadow-[0_32px_64px_rgba(0,0,0,0.45)]">
            <p className="font-display text-[110px] sm:text-[150px] font-black leading-none tracking-tight text-white drop-shadow-[0_20px_30px_rgba(0,0,0,0.45)]">
              404
            </p>
            <p className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-[#FACC15] mt-2">
              This drop link doesn&apos;t exist
            </p>
            <p className="font-mono-tabular text-xs text-white/75 mt-3 break-all">
              Requested path: <span className="text-white font-bold">{location.pathname}</span>
            </p>
          </div>
        </Product3DStage>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] px-6 py-3 text-xs font-black uppercase tracking-wider shadow-xl transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </Link>
          <Link
            to="/#shop-grid"
            className="inline-flex items-center gap-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 px-5 py-3 text-xs font-bold uppercase tracking-wider transition"
          >
            <ShoppingBag className="h-4 w-4" />
            Browse Catalog
          </Link>
          <Link
            to="/track"
            className="inline-flex items-center gap-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 px-5 py-3 text-xs font-bold uppercase tracking-wider transition"
          >
            <Truck className="h-4 w-4" />
            Track Order
          </Link>
        </div>
      </div>
    </section>
  );
}
