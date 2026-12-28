import {
  Download,
  FileText,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AuroraCard,
  AuroraSkeletonLayout,
  DonutChartCard,
  GeoCityPulseMap,
  SparklineKpiCard,
} from '../../components/admin/AdminAuroraUi';
import { InvoiceModal } from '../../components/common/InvoiceModal';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { adminApi } from '../../services/api';

const SEGMENT_BADGE = {
  VIP: 'bg-amber-400/20 text-amber-300 border border-amber-400/35',
  Repeat: 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/35',
  Customer: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30',
  New: 'bg-white/10 text-slate-300 border border-white/15',
  Disabled: 'bg-rose-500/20 text-rose-300 border border-rose-400/30',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { formatPrice } = useSettings();
  const [users, setUsers] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [error, setError] = useState('');

  // Customer CRM Drawer
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [crmDraft, setCrmDraft] = useState({ phone: '', notes: '' });
  const [savingCrm, setSavingCrm] = useState(false);
  const [crmMsg, setCrmMsg] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [userData, subData, anaData] = await Promise.all([
        adminApi.listUsers(),
        adminApi.listSubscribers(),
        adminApi.getAnalytics({ range: '30d' }),
      ]);
      setUsers(userData.users || []);
      setSubscribers(subData.subscribers || []);
      setAnalytics(anaData);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const crmMetrics = useMemo(() => {
    const buyers = users.filter((u) => (u.orderCount || 0) > 0);
    const vipCount = users.filter((u) => u.segment === 'VIP').length;
    const repeatCount = users.filter((u) => u.segment === 'Repeat').length;
    const customerOnly = users.filter((u) => u.segment === 'Customer').length;
    const newOnly = users.filter((u) => u.segment === 'New').length;
    const combinedLtv = users.reduce((acc, u) => acc + Number(u.totalSpent || 0), 0);
    const last30Signups = users.filter(
      (u) => Date.now() - new Date(u.createdAt).getTime() <= 30 * 86400000
    ).length;

    return {
      totalAccounts: users.length,
      activeBuyers: buyers.length,
      last30Signups,
      combinedLtv,
      vipCount,
      repeatCount,
      customerOnly,
      newOnly,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (segmentFilter !== 'All' && u.segment !== segmentFilter) return false;
      if (!q) return true;
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q) ||
        u.lastShippingAddress?.city?.toLowerCase().includes(q)
      );
    });
  }, [users, search, segmentFilter]);

  const full = analytics?.fullAnalysis?.summary || {};
  const spark = analytics?.fullAnalysis?.sparklines || {};
  const geo = analytics?.fullAnalysis?.geoBreakdown || [];
  const signupBuckets = analytics?.fullAnalysis?.customerAnalytics?.signupBuckets || [];
  const cohorts = analytics?.fullAnalysis?.customerAnalytics?.cohortRetention || [];
  const maxSignup = Math.max(1, ...signupBuckets.map((b) => Math.max(b.signups || 0, b.buyers || 0)));

  async function openCustomerCrm(u) {
    setSelectedCustomer(u);
    setCrmDraft({ phone: u.phone || '', notes: u.notes || '' });
    setCrmMsg('');
    setLoadingOrders(true);
    try {
      const res = await adminApi.getCustomerOrders(u._id);
      setCustomerOrders(res.orders || []);
    } catch {
      setCustomerOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }

  async function handleSaveCrm(e) {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingCrm(true);
    setCrmMsg('');
    try {
      await adminApi.updateUser(selectedCustomer._id, {
        phone: crmDraft.phone,
        notes: crmDraft.notes,
      });
      setCrmMsg('Customer CRM details saved!');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingCrm(false);
    }
  }

  async function handleRoleChange(userId, role) {
    setError('');
    try {
      await adminApi.updateUser(userId, { role });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleActive(u) {
    setError('');
    try {
      await adminApi.updateUser(u._id, { isActive: !u.isActive });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleExportCustomersCsv() {
    const headers = ['Name', 'Email', 'Phone', 'City', 'Segment', 'Orders', 'Total Spent', 'Role', 'Status'];
    const rows = filteredUsers.map((u) =>
      [
        u.name,
        u.email,
        u.phone || '',
        u.lastShippingAddress?.city || '',
        u.segment,
        u.orderCount || 0,
        u.totalSpent || 0,
        u.role,
        u.isActive ? 'Active' : 'Disabled',
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customers-crm-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 text-xs">
      {/* Header matching `00:03.000` */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Customers
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Who shops with your store, LTV segments, CRM &amp; where orders ship
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleExportCustomersCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 font-bold text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {loading && users.length === 0 ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          {/* Row 1: 4 Sparkline KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SparklineKpiCard
              title="Total Accounts"
              value={crmMetrics.totalAccounts}
              deltaPct={full.periodDeltas?.customersPct}
              subtitle="registered users & admins"
              icon={Users}
              sparkline={spark.customers}
              accentColor="#38BDF8"
              glow="cyan"
            />
            <SparklineKpiCard
              title="Paying Buyers"
              value={crmMetrics.activeBuyers}
              subtitle={`Combined LTV: ${formatPrice(crmMetrics.combinedLtv)}`}
              icon={ShoppingBag}
              sparkline={spark.orders}
              accentColor="#818CF8"
              glow="indigo"
            />
            <SparklineKpiCard
              title="New Sign-Ups"
              value={crmMetrics.last30Signups}
              subtitle="joined in last 30 days"
              icon={UserPlus}
              sparkline={signupBuckets.map((b) => b.signups)}
              accentColor="#C084FC"
              glow="violet"
            />
            <SparklineKpiCard
              title="Repeat Rate"
              value={`${full.repeatRate || 0}%`}
              subtitle={`${full.repeatBuyers || 0} repeat customers`}
              icon={TrendingUp}
              sparkline={spark.profit}
              accentColor="#34D399"
              glow="emerald"
            />
          </div>

          {/* Row 2: Where Customers Are (Geo City Pulse Map + Top Cities) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-8" glow="violet">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Where your customers are</h2>
                  <p className="text-[11px] text-slate-400">
                    Active shipping cities computed from real orders
                  </p>
                </div>
                <span className="text-[10px] font-mono-tabular text-amber-300">
                  ● Order hotspots
                </span>
              </div>
              <GeoCityPulseMap cities={geo} valueFormatter={formatPrice} />
            </AuroraCard>

            <AuroraCard className="lg:col-span-4" glow="indigo">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Top cities</h2>
                  <p className="text-[11px] text-slate-400">By order revenue</p>
                </div>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {geo.length} cities
                </span>
              </div>

              {geo.length === 0 ? (
                <p className="py-12 text-center text-slate-500">
                  City distribution populates after your first shipped order.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {geo.slice(0, 6).map((c) => (
                    <div
                      key={`${c.city}-${c.state}`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{c.city}</p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {c.state || 'India'} · {c.orders} orders
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-tabular font-bold text-white">
                          {formatPrice(c.revenue)}
                        </p>
                        <p className="font-mono-tabular text-[10px] text-cyan-300">{c.sharePct}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AuroraCard>
          </div>

          {/* Row 3: 3 Bento Panels (`New Sign-ups`, `Segments Donut`, `Cohort Retention`) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-4" glow="cyan">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Sign-ups &amp; Buyers</h2>
                  <p className="text-[11px] text-slate-400">Recent daily activity</p>
                </div>
                <span className="font-mono-tabular text-xs font-black text-cyan-300">
                  +{crmMetrics.last30Signups}
                </span>
              </div>

              <div className="h-32 flex items-end gap-1.5 pt-2">
                {signupBuckets.map((b) => {
                  const val = Math.max(b.signups || 0, b.buyers || 0);
                  const hPct = val > 0 ? Math.max(16, Math.round((val / maxSignup) * 100)) : 8;
                  return (
                    <div
                      key={b.date}
                      title={`${b.label}: ${b.signups} signups · ${b.buyers} buyers`}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                    >
                      <div
                        className={`w-full rounded-t ${
                          val > 0
                            ? 'bg-gradient-to-t from-indigo-500 to-cyan-300'
                            : 'bg-white/[0.08]'
                        }`}
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-500 mt-2">
                Hover bars for daily signups vs unique buyers
              </p>
            </AuroraCard>

            <AuroraCard className="lg:col-span-4" glow="violet">
              <DonutChartCard
                title="Customer Segments"
                centerLabel="Accounts"
                centerValue={crmMetrics.totalAccounts}
                segments={[
                  { label: 'VIP', value: crmMetrics.vipCount, color: '#FACC15' },
                  { label: 'Repeat', value: crmMetrics.repeatCount, color: '#818CF8' },
                  { label: 'Customer', value: crmMetrics.customerOnly, color: '#22D3EE' },
                  { label: 'New', value: crmMetrics.newOnly, color: '#EC4899' },
                ]}
              />
            </AuroraCard>

            <AuroraCard className="lg:col-span-4" glow="indigo">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Retention by cohort</h2>
                  <p className="text-[11px] text-slate-400">Signup month → purchase rate</p>
                </div>
                <Sparkles className="h-4 w-4 text-fuchsia-300" />
              </div>

              {cohorts.length === 0 ? (
                <p className="py-10 text-center text-slate-500">No cohorts yet.</p>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 text-[10px] font-bold uppercase text-slate-400 pb-1">
                    <span>Month</span>
                    <span className="text-center">Users</span>
                    <span className="text-center">Converted</span>
                    <span className="text-center">Repeat</span>
                  </div>
                  {cohorts.map((c) => (
                    <div key={c.month} className="grid grid-cols-4 items-center gap-1.5 text-[11px]">
                      <span className="font-mono-tabular text-slate-300">{c.month}</span>
                      <span className="rounded-lg bg-white/[0.06] py-1 text-center font-mono-tabular font-bold text-white">
                        {c.users}
                      </span>
                      <span
                        className="rounded-lg py-1 text-center font-mono-tabular font-bold text-white"
                        style={{
                          backgroundColor: `rgba(99, 102, 241, ${Math.max(0.14, c.m0Pct / 100)})`,
                        }}
                      >
                        {c.m0Pct}%
                      </span>
                      <span
                        className="rounded-lg py-1 text-center font-mono-tabular font-bold text-white"
                        style={{
                          backgroundColor: `rgba(192, 132, 252, ${Math.max(0.12, c.m1Pct / 100)})`,
                        }}
                      >
                        {c.m1Pct}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </AuroraCard>
          </div>
        </>
      )}

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 font-semibold text-rose-200">
          {error}
        </div>
      )}

      {/* Search + Segment Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'VIP', 'Repeat', 'Customer', 'New', 'Disabled'].map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setSegmentFilter(seg)}
              className={`rounded-xl px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                segmentFilter === seg
                  ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                  : 'bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] max-w-sm flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone, city..."
            className="w-full rounded-xl border border-white/[0.1] bg-[#0B101E]/85 pl-9 pr-4 py-2 text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Full Customer Directory & CRM Table */}
      <AuroraCard padding="p-0" glow="none">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-300" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            Customer Directory &amp; RBAC ({filteredUsers.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-white/[0.03] border-b border-white/[0.08] font-mono-tabular text-[10px] uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Orders / LTV</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">CRM &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredUsers.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id} className="hover:bg-white/[0.025]">
                    <td className="px-5 py-3">
                      <p className="font-bold text-sm text-white">{u.name}</p>
                      <p className="text-slate-400">{u.email}</p>
                      {(u.phone || u.lastShippingAddress?.city) && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {[u.phone, u.lastShippingAddress?.city].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          SEGMENT_BADGE[u.segment] || SEGMENT_BADGE.New
                        }`}
                      >
                        {u.segment || 'New'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular">
                      <p className="font-bold text-white">{formatPrice(u.totalSpent || 0)}</p>
                      <p className="text-[11px] text-slate-400">{u.orderCount || 0} orders</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        className="rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-1.5 font-bold uppercase text-white disabled:opacity-50"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          u.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openCustomerCrm(u)}
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/25 border border-indigo-400/35 text-indigo-100 hover:bg-indigo-500 hover:text-white px-3 py-1.5 font-bold uppercase cursor-pointer transition"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        Manage CRM
                      </button>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleActive(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 font-bold uppercase text-slate-200 disabled:opacity-40 cursor-pointer hover:bg-white/[0.12] transition"
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Enable
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AuroraCard>

      {/* First Dibs Subscribers */}
      <AuroraCard glow="cyan">
        <div className="flex items-center gap-2 mb-3">
          <Mail className="h-4 w-4 text-cyan-300" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            First Dibs Subscribers ({subscribers.length})
          </h2>
        </div>

        {subscribers.length === 0 ? (
          <p className="text-slate-400">No newsletter subscribers yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {subscribers.map((sub) => (
              <span
                key={sub._id}
                className="rounded-xl bg-white/[0.05] border border-white/[0.08] px-3.5 py-1.5 font-mono-tabular font-semibold text-slate-200"
              >
                {sub.email}
              </span>
            ))}
          </div>
        )}
      </AuroraCard>

      {/* Customer CRM Drawer Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setSelectedCustomer(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-[#080C18] border-l border-white/[0.1] text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-[#0B101E]">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-indigo-300">
                  CUSTOMER CRM PROFILE · {selectedCustomer.segment}
                </p>
                <h2 className="text-2xl font-black text-white">{selectedCustomer.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Orders</p>
                  <p className="font-mono-tabular text-xl font-black text-white mt-0.5">
                    {selectedCustomer.orderCount || 0}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Spent</p>
                  <p className="font-mono-tabular text-xl font-black text-emerald-300 mt-0.5">
                    {formatPrice(selectedCustomer.totalSpent || 0)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Joined</p>
                  <p className="font-mono-tabular text-xs font-bold text-white mt-1">
                    {new Date(selectedCustomer.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-2">
                <p className="font-bold uppercase tracking-wider text-slate-400">
                  Contact &amp; Shipping Snapshot
                </p>
                <p className="flex items-center gap-2 font-semibold text-white">
                  <Mail className="h-3.5 w-3.5 text-cyan-300" />
                  {selectedCustomer.email}
                </p>
                {selectedCustomer.lastShippingAddress && (
                  <p className="flex items-start gap-2 text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-indigo-300 mt-0.5 shrink-0" />
                    <span>
                      {selectedCustomer.lastShippingAddress.street},{' '}
                      {selectedCustomer.lastShippingAddress.city},{' '}
                      {selectedCustomer.lastShippingAddress.state}{' '}
                      {selectedCustomer.lastShippingAddress.postalCode}
                    </span>
                  </p>
                )}
              </div>

              <form
                onSubmit={handleSaveCrm}
                className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-3"
              >
                <p className="font-bold uppercase tracking-wider text-slate-400">
                  CRM Phone &amp; Internal Notes
                </p>
                <div>
                  <label className="block font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <Phone className="h-3 w-3 text-cyan-300" />
                    Customer Phone
                  </label>
                  <input
                    value={crmDraft.phone}
                    onChange={(e) => setCrmDraft({ ...crmDraft, phone: e.target.value })}
                    placeholder="+91..."
                    className="w-full rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-2 font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Admin CRM Notes</label>
                  <textarea
                    rows={3}
                    value={crmDraft.notes}
                    onChange={(e) => setCrmDraft({ ...crmDraft, notes: e.target.value })}
                    placeholder="VIP preferences, delivery instructions, follow-up notes..."
                    className="w-full rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-2 text-white"
                  />
                </div>
                {crmMsg && <p className="font-bold text-emerald-300">{crmMsg}</p>}
                <button
                  type="submit"
                  disabled={savingCrm}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-4 py-2 font-bold uppercase cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingCrm ? 'Saving...' : 'Save CRM Details'}
                </button>
              </form>

              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-cyan-300" />
                  Customer Order History ({customerOrders.length})
                </h3>
                {loadingOrders ? (
                  <p className="font-mono-tabular text-slate-400">Loading orders...</p>
                ) : customerOrders.length === 0 ? (
                  <p className="rounded-2xl bg-white/[0.03] p-4 text-slate-400 border border-white/[0.08]">
                    This customer has not placed an order yet.
                  </p>
                ) : (
                  customerOrders.map((ord) => (
                    <div
                      key={ord._id}
                      className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono-tabular font-bold text-white">{ord.orderNumber}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(ord.createdAt).toLocaleDateString()} · {ord.status} ·{' '}
                          {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-black text-sm text-white">
                          {ord.currencySymbol}
                          {ord.totalAmount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(ord)}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-400 text-[#141210] hover:bg-white px-3 py-1.5 font-black uppercase cursor-pointer transition"
                        >
                          <FileText className="h-3 w-3" />
                          Invoice
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
