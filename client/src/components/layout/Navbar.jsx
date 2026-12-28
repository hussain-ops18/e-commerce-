import {
  ArrowUpRight,
  Compass,
  Heart,
  Layers,
  LogOut,
  Menu,
  MessageCircleQuestion,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { resolveMediaUrl } from '../../services/api';

/**
 * Shared warm smoked-crystal glass pod with pointer-tracked cream/gold specular sheen.
 */
function GlassPod({ children, scrolled, className = '' }) {
  const podRef = useRef(null);
  const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

  function handlePointerMove(e) {
    if (!podRef.current) return;
    const rect = podRef.current.getBoundingClientRect();
    setSpot({
      x: Math.round(e.clientX - rect.left),
      y: Math.round(e.clientY - rect.top),
      active: true,
    });
  }

  return (
    <div
      ref={podRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
      style={{
        boxShadow: scrolled
          ? 'inset 0 1px 1px rgba(255,255,255,0.28), 0 14px 36px rgba(0,0,0,0.42)'
          : 'inset 0 1px 1px rgba(255,255,255,0.24), 0 10px 28px rgba(0,0,0,0.28)',
      }}
      className={`relative overflow-hidden rounded-full border backdrop-blur-2xl backdrop-saturate-150 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        scrolled
          ? 'bg-[#141210]/64 border-white/25'
          : 'bg-[#141210]/38 border-white/20'
      } ${className}`}
    >
      {/* Top crystal glass meniscus reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-1/2 rounded-t-full bg-gradient-to-b from-white/14 via-white/[0.03] to-transparent"
      />

      {/* Warm cream/gold specular cursor light */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          spot.active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: `radial-gradient(180px circle at ${spot.x}px ${spot.y}px, rgba(250, 204, 21, 0.16), rgba(245, 240, 232, 0.08) 48%, transparent 74%)`,
        }}
      />

      <div className="relative z-10 flex items-center">{children}</div>
    </div>
  );
}

export function Navbar() {
  const { settings } = useSettings();
  const { user, isAdmin, wishlist, logout } = useAuth();
  const { totals, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [spotlight, setSpotlight] = useState({ left: 0, width: 0, visible: false });

  const trackRef = useRef(null);
  const itemRefs = useRef({});
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';

  useEffect(() => {
    function handleScroll() {
      const y = window.scrollY || 0;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrolled(y > 24);
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);
    }

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  function handleSectionNav(sectionId) {
    setMobileOpen(false);
    if (isHome) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${sectionId}`);
    }
  }

  function moveSpotlight(id) {
    const el = itemRefs.current[id];
    const track = trackRef.current;
    if (!el || !track) return;
    setSpotlight({
      left: el.offsetLeft,
      width: el.offsetWidth,
      visible: true,
    });
  }

  function clearSpotlight() {
    setSpotlight((prev) => ({ ...prev, visible: false }));
  }

  const navItems = [
    { id: 'shop', label: 'Shop', type: 'section', target: 'shop-grid', Icon: Store, visible: true },
    {
      id: 'bundle',
      label: 'Build Pack',
      type: 'section',
      target: 'bundle-builder',
      Icon: Layers,
      visible: Boolean(settings.bundleEnabled),
    },
    { id: 'track', label: 'Track Order', type: 'route', to: '/track', Icon: Compass, visible: true },
    {
      id: 'faq',
      label: 'Q&A',
      type: 'section',
      target: 'faq-section',
      Icon: MessageCircleQuestion,
      visible: true,
    },
    {
      id: 'orders',
      label: 'My Orders',
      type: 'route',
      to: '/orders',
      Icon: Package,
      visible: Boolean(user),
    },
  ].filter((item) => item.visible);

  return (
    <header
      className={`fixed top-3.5 left-1/2 -translate-x-1/2 z-50 text-[#F5F0E8] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        scrolled ? 'w-[min(91vw,1030px)]' : 'w-[min(95vw,1180px)]'
      }`}
    >
      <div
        className={`flex items-center justify-between transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled ? 'gap-1.5' : 'gap-2 sm:gap-3'
        }`}
      >
        {/* Pod 1: Brand Emblem */}
        <GlassPod scrolled={scrolled} className="px-1.5 sm:px-2 py-1.5 shrink-0">
          <Link
            to="/"
            title={settings.storeName}
            onClick={() => setMobileOpen(false)}
            className="group flex items-center gap-2 sm:gap-2.5 pr-1 sm:pr-2 transition-all duration-300"
          >
            <span className="relative inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FACC15] text-[#141210] shadow-md transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110 overflow-hidden">
              {settings.logoUrl ? (
                <img
                  src={resolveMediaUrl(settings.logoUrl)}
                  alt={settings.storeName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span className="font-display text-sm font-black">
                  {(settings.storeName || 'K').slice(0, 1)}
                </span>
              )}
            </span>

            <span className="font-display text-sm sm:text-base font-black tracking-wide uppercase text-[#F5F0E8] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
              {settings.storeName}
            </span>
          </Link>
        </GlassPod>

        {/* Pod 2: Center Desktop Icon + Title Magnetic Navigation Rail */}
        <GlassPod scrolled={scrolled} className="hidden lg:block px-1.5 py-1.5">
          {/* Slim warm gold-to-crimson scroll progress hairline */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-5 bottom-0 h-[2px] overflow-hidden rounded-full transition-opacity duration-300 ${
              scrolled ? 'opacity-100' : 'opacity-45'
            }`}
          >
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-[#FACC15] via-[#F97316] to-[#B91C1C] transition-transform duration-150 ease-out"
              style={{ transform: `scaleX(${scrollProgress})` }}
            />
          </div>

          <nav
            ref={trackRef}
            onMouseLeave={clearSpotlight}
            aria-label="Primary navigation"
            className="relative flex items-center gap-0.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap"
          >
            {/* Sliding warm translucent gold capsule */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 bottom-0 rounded-full bg-[#FACC15]/18 border border-[#FACC15]/45 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                spotlight.visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
              }`}
              style={{
                left: `${spotlight.left}px`,
                width: `${spotlight.width}px`,
              }}
            />

            {navItems.map((item) => {
              const Icon = item.Icon;
              const isActive =
                item.type === 'route' && location.pathname.startsWith(item.to);

              const sharedClass = `group relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'text-[#FACC15] bg-[#FACC15]/15 border border-[#FACC15]/40'
                  : 'text-[#F5F0E8]/90 hover:text-white border border-transparent'
              }`;

              const inner = (
                <>
                  <Icon
                    className={`h-3.5 w-3.5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:-rotate-6 ${
                      isActive ? 'text-[#FACC15]' : 'text-[#F5F0E8]/80 group-hover:text-[#FACC15]'
                    }`}
                  />
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-3.5 bottom-0.5 h-[1.5px] rounded-full bg-[#FACC15] transition-transform duration-300 origin-center ${
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />
                </>
              );

              if (item.type === 'section') {
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[item.id] = el;
                    }}
                    type="button"
                    title={item.label}
                    onMouseEnter={() => moveSpotlight(item.id)}
                    onFocus={() => moveSpotlight(item.id)}
                    onClick={() => handleSectionNav(item.target)}
                    className={sharedClass}
                  >
                    {inner}
                  </button>
                );
              }

              return (
                <Link
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[item.id] = el;
                  }}
                  to={item.to}
                  title={item.label}
                  onMouseEnter={() => moveSpotlight(item.id)}
                  onFocus={() => moveSpotlight(item.id)}
                  className={sharedClass}
                >
                  {inner}
                </Link>
              );
            })}

            {isAdmin && (
              <Link
                to="/admin"
                title="Admin Console"
                className="group relative z-10 ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] text-[#141210] px-3.5 py-1.5 font-extrabold hover:bg-[#FDE047] hover:scale-[1.03] active:scale-[0.98] transition"
              >
                <ShieldCheck className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-12" />
                <span>Admin</span>
                <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            )}
          </nav>
        </GlassPod>

        {/* Pod 3: Wishlist + Account + Cream-to-Gold Bag Pod */}
        <GlassPod scrolled={scrolled} className="px-1.5 py-1.5">
          <div className="flex items-center gap-1.5">
            <Link
              to="/wishlist"
              title="Wishlist"
              aria-label="Wishlist"
              className="group relative hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 hover:bg-white/16 hover:border-[#FACC15]/45 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-all duration-200"
            >
              <Heart className="h-4 w-4 text-[#F5F0E8] transition-all duration-300 group-hover:scale-115 group-hover:-rotate-12 group-hover:text-rose-400" />
              <span className="hidden xl:inline text-[11px] text-[#F5F0E8]">Saved</span>
              {wishlist.length > 0 && (
                <span className="h-4 min-w-4 rounded-full bg-[#FACC15] text-[#141210] px-1 text-[10px] font-black flex items-center justify-center shadow">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 pl-1.5 pr-1.5 py-1 text-xs">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FACC15] text-[#141210] text-[10px] font-black uppercase">
                  {(user.name || 'U').slice(0, 1)}
                </span>
                <span className="hidden xl:inline max-w-[82px] truncate font-semibold text-[#F5F0E8]">
                  {user.name}
                </span>
                <button
                  type="button"
                  title="Sign Out"
                  onClick={logout}
                  className="group inline-flex items-center gap-1 rounded-full bg-white/12 hover:bg-[#B91C1C] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer"
                >
                  <LogOut className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                  <span>Exit</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                title="Sign In"
                className="group hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 hover:bg-white/16 hover:border-[#FACC15]/45 px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-all duration-200"
              >
                <User className="h-3.5 w-3.5 text-[#F5F0E8] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 group-hover:text-[#FACC15]" />
                <span>Login</span>
              </Link>
            )}

            {/* Tactile Cream-to-Gold Bag CTA */}
            <button
              type="button"
              title="Open Shopping Bag"
              onClick={() => setDrawerOpen(true)}
              className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#F5F0E8] text-[#141210] hover:bg-[#FACC15] px-3 sm:px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-md hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
              <span>Bag</span>
              <span
                key={totals.itemCount}
                className="nav-bag-pop font-mono-tabular rounded-full bg-[#141210] text-[#F5F0E8] px-1.5 py-0.5 text-[10px]"
              >
                {totals.itemCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              title="Menu"
              className="lg:hidden inline-flex items-center justify-center rounded-full border border-white/15 bg-white/10 hover:bg-white/20 p-2 transition cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </GlassPod>
      </div>

      {/* Smoked Crystal Mobile Drawer */}
      {mobileOpen && (
        <div className="nav-drawer-enter mt-2.5 rounded-3xl bg-[#141210]/88 backdrop-blur-2xl backdrop-saturate-150 border border-white/20 p-3.5 text-[#F5F0E8] shadow-[0_24px_60px_rgba(0,0,0,0.55)] lg:hidden flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wider">
          {[
            {
              key: 'shop',
              label: 'Shop Catalog',
              Icon: Store,
              action: () => handleSectionNav('shop-grid'),
            },
            ...(settings.bundleEnabled
              ? [
                  {
                    key: 'bundle',
                    label: 'Build a Pack',
                    Icon: Layers,
                    action: () => handleSectionNav('bundle-builder'),
                  },
                ]
              : []),
            { key: 'track', label: 'Track Order', Icon: Compass, to: '/track' },
            {
              key: 'wishlist',
              label: `Saved Wishlist (${wishlist.length})`,
              Icon: Heart,
              to: '/wishlist',
            },
            ...(user
              ? [{ key: 'orders', label: 'My Orders', Icon: Package, to: '/orders' }]
              : []),
          ].map((entry, idx) => {
            const Icon = entry.Icon;
            const style = { animationDelay: `${idx * 40}ms` };
            if (entry.to) {
              return (
                <Link
                  key={entry.key}
                  to={entry.to}
                  onClick={() => setMobileOpen(false)}
                  style={style}
                  className="nav-item-stagger flex items-center justify-between rounded-2xl border border-white/10 bg-white/8 hover:bg-white/14 hover:border-[#FACC15]/40 px-3.5 py-2.5 transition"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[#FACC15]" />
                    {entry.label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                </Link>
              );
            }
            return (
              <button
                key={entry.key}
                type="button"
                onClick={entry.action}
                style={style}
                className="nav-item-stagger flex items-center justify-between rounded-2xl border border-white/10 bg-white/8 hover:bg-white/14 hover:border-[#FACC15]/40 px-3.5 py-2.5 transition text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-3.5 w-3.5 text-[#FACC15]" />
                  {entry.label}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
              </button>
            );
          })}

          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="mt-1 flex items-center justify-between rounded-2xl bg-[#FACC15] text-[#141210] px-3.5 py-2.5 font-extrabold"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4" />
                    Admin Console
                  </span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="flex items-center justify-between rounded-2xl border border-[#B91C1C]/40 bg-[#B91C1C]/18 px-3.5 py-2.5 text-red-200 hover:bg-[#B91C1C]/30 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out ({user.name})
                </span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-1 rounded-2xl bg-[#F5F0E8] hover:bg-[#FACC15] text-[#141210] px-3.5 py-2.5 text-center font-extrabold transition"
            >
              Login / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
