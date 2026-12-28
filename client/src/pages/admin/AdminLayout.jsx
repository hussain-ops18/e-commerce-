import {
  ArrowLeft,
  BarChart3,
  Boxes,
  Command,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Package,
  Search,
  Settings,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { AdminCommandPalette } from '../../components/admin/AdminAuroraUi';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { ordersApi } from '../../services/api';

const OVERVIEW_LINKS = [
  { to: '/admin', end: true, label: 'Home', hint: 'Overview, revenue & live today', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Customers', hint: 'CRM, geo map & audience', icon: Users },
  { to: '/admin/analytics', label: 'Finance', hint: 'Day analysis, margin & trends', icon: BarChart3 },
  { to: '/admin/products', label: 'Products', hint: 'Catalog, 3D GLB & variants', icon: Package },
];

const WORKSPACE_LINKS = [
  { to: '/admin/inventory', label: 'Inventory', hint: 'Stock levels & variant restock', icon: Boxes },
  { to: '/admin/orders', label: 'Orders', hint: 'Fulfillment, UPI & invoices', icon: ShoppingCart },
  { to: '/admin/promotions', label: 'Promotions', hint: 'Ads, flash banners & coupon codes', icon: Megaphone },
  { to: '/admin/settings', label: 'Settings', hint: 'Store brand, UPI QR & AI keys', icon: Settings },
];

export function AdminLayout() {
  const { user, logout, lockAdminVault, vaultMeta } = useAuth();
  const { settings } = useSettings();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [attentionCount, setAttentionCount] = useState(0);

  useEffect(() => {
    const idleMs = Math.max(1, Number(vaultMeta?.autoLockMinutes || 15)) * 60 * 1000;
    let timer = setTimeout(() => {
      lockAdminVault();
    }, idleMs);

    function resetIdleTimer() {
      if (vaultMeta?.expiresAt && new Date(vaultMeta.expiresAt).getTime() <= Date.now()) {
        lockAdminVault();
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        lockAdminVault();
      }, idleMs);
    }

    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [lockAdminVault, vaultMeta?.autoLockMinutes, vaultMeta?.expiresAt]);

  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    ordersApi
      .adminList()
      .then((res) => {
        const s = res?.stats;
        if (s) {
          setAttentionCount((s.pendingOrders || 0) + (s.pendingUpiVerifications || 0));
        }
      })
      .catch(() => {});
  }, []);

  const renderLink = (item) => {
    const Icon = item.icon;
    const isOrders = item.to === '/admin/orders';
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        className={({ isActive }) =>
          `group flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold tracking-wide whitespace-nowrap transition ${
            isActive
              ? 'bg-gradient-to-r from-indigo-500/25 via-indigo-400/12 to-transparent border border-indigo-400/35 text-white shadow-[0_0_24px_rgba(99,102,241,0.18)]'
              : 'text-slate-400 border border-transparent hover:bg-white/[0.04] hover:text-slate-100'
          }`
        }
      >
        <span className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 shrink-0 text-indigo-300/80 group-hover:text-cyan-300 transition-colors" />
          {item.label}
        </span>
        {isOrders && attentionCount > 0 && (
          <span className="rounded-full bg-fuchsia-500/25 border border-fuchsia-400/40 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-fuchsia-200">
            {attentionCount}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <div className="admin-aurora-shell relative min-h-screen flex flex-col lg:flex-row overflow-x-hidden">
      {/* Ambient Aurora Mesh Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-fuchsia-600/15 blur-[130px]" />
      </div>

      {/* Left Sidebar Rail */}
      <aside className="relative z-20 lg:w-64 shrink-0 bg-[#080C18]/90 backdrop-blur-2xl border-b lg:border-b-0 lg:border-r border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center font-display text-sm font-black text-white shadow-lg">
                {(settings.storeName || 'K').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white truncate">
                    {settings.storeName || 'KartVault'}
                  </span>
                  <span className="rounded-md bg-white/10 border border-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-200">
                    Admin
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={lockAdminVault}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-400/15 border border-amber-400/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-200"
              >
                <Lock className="h-3 w-3" />
                Lock
              </button>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-bold text-slate-200"
              >
                Sign Out
              </button>
            </div>
          </div>

          {/* ⌘K Command Search Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-2 text-xs text-slate-400 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              Search admin...
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-400">
              <Command className="h-2.5 w-2.5" />K
            </span>
          </button>

          {/* Navigation Groups */}
          <div className="space-y-4">
            <div>
              <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Overview
              </p>
              <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
                {OVERVIEW_LINKS.map(renderLink)}
              </nav>
            </div>

            <div>
              <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Workspace
              </p>
              <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
                {WORKSPACE_LINKS.map(renderLink)}
              </nav>
            </div>
          </div>
        </div>

        {/* Bottom Profile & Storefront Link */}
        <div className="hidden lg:flex flex-col gap-2 pt-4 border-t border-white/[0.08]">
          <div className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-500 flex items-center justify-center text-xs font-black text-white">
                {(user?.name || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{user?.name || 'Admin'}</p>
                <p className="text-[10px] text-slate-400">Super admin</p>
              </div>
            </div>
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
          </div>

          <button
            type="button"
            onClick={lockAdminVault}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/12 hover:bg-amber-400/22 border border-amber-400/30 px-2.5 py-2 text-[11px] font-semibold text-amber-200 cursor-pointer transition"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock Security Vault
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <NavLink
              to="/"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-2.5 py-2 text-[11px] font-semibold text-slate-200 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Storefront
            </NavLink>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 px-2.5 py-2 text-[11px] font-semibold text-rose-300 cursor-pointer transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 p-5 sm:p-7 lg:p-8 overflow-x-hidden">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        routes={[...OVERVIEW_LINKS, ...WORKSPACE_LINKS]}
      />
    </div>
  );
}
