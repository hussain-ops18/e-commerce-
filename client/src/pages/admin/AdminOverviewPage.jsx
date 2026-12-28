import {
  Activity,
  AlertTriangle,
  Boxes,
  Calendar,
  Download,
  FileText,
  IndianRupee,
  QrCode,
  RefreshCw,
  ShoppingCart,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AuroraCard,
  AuroraSkeletonLayout,
  CircularGoalRing,
  SmoothAreaChart,
  SparklineKpiCard,
} from '../../components/admin/AdminAuroraUi';
import { InvoiceModal } from '../../components/common/InvoiceModal';
import { ProductThumbnail } from '../../components/common/ProductThumbnail';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { adminApi, ordersApi } from '../../services/api';

function formatRelative(dateStr) {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(dateStr).getTime()) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hr = Math.round(diffMin / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.round(hr / 24)}d ago`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function AdminOverviewPage() {
  const { user } = useAuth();
  const { formatPrice } = useSettings();
  const [range, setRange] = useState('30d');
  const [chartMetric, setChartMetric] = useState('revenue');
  const [rankTab, setRankTab] = useState('category');
  const [analytics, setAnalytics] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [anaData, ordData] = await Promise.all([
        adminApi.getAnalytics({ range }),
        ordersApi.adminList(),
      ]);
      setAnalytics(anaData);
      setRecentOrders((ordData.orders || []).slice(0, 5));
    } catch {
      // Keep graceful empty state
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const full = analytics?.fullAnalysis?.summary || {};
  const deltas = full.periodDeltas || {};
  const spark = analytics?.fullAnalysis?.sparklines || {};
  const dailySeries = useMemo(
    () => analytics?.fullAnalysis?.dailySeries || [],
    [analytics]
  );
  const categories = analytics?.fullAnalysis?.categoryBreakdown || [];
  const geo = analytics?.fullAnalysis?.geoBreakdown || [];
  const day = analytics?.dayAnalysis?.summary || {};
  const hourly = analytics?.dayAnalysis?.hourlySeries || [];

  const maxHourRev = Math.max(1, ...hourly.map((h) => h.revenue || 0));
  const dailyGoalTarget = Math.max(5000, Math.round((full.aov || 1500) * 5));
  const dailyGoalPct = Math.min(100, Math.round(((day.revenue || 0) / dailyGoalTarget) * 100));
  const attentionItems =
    (full.lowStockCount || 0) + (full.activePaymentSessions || 0);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  function handleExportSummaryCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Net Revenue', full.netRevenue || 0],
      ['Estimated Profit', full.estimatedProfit || 0],
      ['Total Orders', full.totalOrders || 0],
      ['Paying Customers', full.buyingCustomers || 0],
      ['Today Revenue', day.revenue || 0],
      ['Today Orders', day.ordersCount || 0],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `store-overview-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Top Greeting Command Bar (`00:01.500`) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            <Sun className="h-6 w-6 text-amber-300" />
            {getGreeting()}, {user?.name?.split(' ')[0] || 'Admin'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {todayFormatted} ·{' '}
            <span className={attentionItems > 0 ? 'text-amber-300 font-semibold' : ''}>
              {attentionItems} {attentionItems === 1 ? 'item needs' : 'items need'} attention
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 text-xs text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-indigo-300" />
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="bg-transparent font-semibold text-white focus:outline-none [color-scheme:dark]"
            >
              <option value="7d" className="bg-[#0B101E]">Last 7 days</option>
              <option value="30d" className="bg-[#0B101E]">Last 30 days</option>
              <option value="90d" className="bg-[#0B101E]">Last 90 days</option>
              <option value="all" className="bg-[#0B101E]">All time</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadAll}
            title="Refresh metrics"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportSummaryCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 cursor-pointer transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {loading && !analytics ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          {/* Row 1: 4 Sparkline KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SparklineKpiCard
              title="Revenue"
              value={formatPrice(full.netRevenue || 0)}
              deltaPct={deltas.revenuePct}
              icon={IndianRupee}
              sparkline={spark.revenue}
              accentColor="#38BDF8"
              glow="cyan"
            />
            <SparklineKpiCard
              title="Active Customers"
              value={full.buyingCustomers || full.totalCustomers || 0}
              deltaPct={deltas.customersPct}
              icon={Users}
              sparkline={spark.customers}
              accentColor="#818CF8"
              glow="indigo"
            />
            <SparklineKpiCard
              title="Orders"
              value={full.totalOrders || 0}
              deltaPct={deltas.ordersPct}
              icon={ShoppingCart}
              sparkline={spark.orders}
              accentColor="#C084FC"
              glow="violet"
            />
            <SparklineKpiCard
              title="Net Profit"
              value={formatPrice(full.estimatedProfit || 0)}
              deltaPct={deltas.profitPct}
              icon={TrendingUp}
              sparkline={spark.profit}
              accentColor="#34D399"
              glow="emerald"
            />
          </div>

          {/* Row 2: Main Revenue/Orders Area Chart (8) + Today Live Radial Card (4) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-8" glow="indigo">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {chartMetric === 'revenue' ? 'Revenue' : 'Orders'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Period performance · by day
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-white/[0.05] p-1 border border-white/[0.08]">
                  {[
                    { id: 'revenue', label: 'Revenue' },
                    { id: 'orders', label: 'Orders' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartMetric(tab.id)}
                      className={`rounded-lg px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                        chartMetric === tab.id
                          ? 'bg-indigo-500/30 text-white border border-indigo-400/30'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <SmoothAreaChart
                data={dailySeries}
                series={
                  chartMetric === 'revenue'
                    ? [{ key: 'revenue', label: 'Revenue', color: '#818CF8', fill: true }]
                    : [{ key: 'orders', label: 'Orders', color: '#22D3EE', fill: true }]
                }
                valueFormatter={(v) => (chartMetric === 'revenue' ? formatPrice(v) : String(v))}
                height={205}
              />
            </AuroraCard>

            <AuroraCard className="lg:col-span-4 flex flex-col justify-between" glow="cyan">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-bold text-white">Today</h2>
                  <p className="text-[11px] text-slate-400">{day.date || 'Live'}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 my-2">
                <CircularGoalRing percent={dailyGoalPct} label="of daily goal" size={114} />

                <div className="flex-1 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">● Revenue</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {formatPrice(day.revenue || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">● Orders</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {day.ordersCount || 0}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">● Units</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {day.unitsSold || 0}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">● Margin</span>
                    <span className="font-mono-tabular font-bold text-emerald-300">
                      {formatPrice(day.estimatedProfit || 0)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Mini 24-Hour Strip */}
              <div className="pt-3 border-t border-white/[0.08] space-y-1.5">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Revenue by hour</span>
                  <span className="font-mono-tabular">00:00 – now</span>
                </div>
                <div className="h-9 flex items-end gap-0.5">
                  {hourly.map((h) => {
                    const pct =
                      h.revenue > 0 ? Math.max(15, Math.round((h.revenue / maxHourRev) * 100)) : 8;
                    return (
                      <div
                        key={h.hour}
                        title={`${h.label}: ${formatPrice(h.revenue)} (${h.orders} orders)`}
                        className={`flex-1 rounded-t ${
                          h.revenue > 0
                            ? 'bg-gradient-to-t from-indigo-500 to-cyan-300'
                            : 'bg-white/[0.08]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    );
                  })}
                </div>
              </div>
            </AuroraCard>
          </div>

          {/* Row 3: 3 Bento Bottom Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Recent Orders */}
            <AuroraCard className="lg:col-span-5" glow="indigo">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-white">Recent orders</h2>
                  <p className="text-[11px] text-slate-400">
                    {full.totalOrders || 0} orders in selected period
                  </p>
                </div>
                <Link
                  to="/admin/orders"
                  className="text-xs font-semibold text-indigo-300 hover:text-white transition"
                >
                  View all →
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">No orders placed yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {recentOrders.map((ord) => {
                    const firstItem = ord.items?.[0];
                    const isPaid = ord.paymentStatus === 'paid';
                    const isCancelled = ord.status === 'Cancelled';
                    return (
                      <div
                        key={ord._id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] px-3 py-2.5 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 shrink-0 rounded-lg bg-white/10 p-1 flex items-center justify-center">
                            <ProductThumbnail
                              src={firstItem?.imageUrl}
                              hasModel={Boolean(firstItem?.model3dUrl)}
                              alt={firstItem?.name || ord.orderNumber}
                              className="h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {firstItem?.name || `${ord.bundles?.length || 1} Pack Bundle`}
                            </p>
                            <p className="font-mono-tabular text-[10px] text-slate-400 truncate">
                              {ord.orderNumber} · {ord.shippingAddress?.fullName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-tabular text-xs font-bold text-white">
                            {ord.currencySymbol}
                            {ord.totalAmount}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isCancelled
                                ? 'bg-rose-500/20 text-rose-300'
                                : isPaid
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-indigo-500/20 text-indigo-200'
                            }`}
                          >
                            {isPaid ? 'Paid' : ord.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(ord)}
                            title="Open Visual Invoice"
                            className="rounded-lg bg-white/[0.06] hover:bg-indigo-500/30 p-1.5 text-slate-300 hover:text-white cursor-pointer transition"
                          >
                            <FileText className="h-3 w-3" />
                          </button>
                          <span className="hidden sm:inline font-mono-tabular text-[10px] text-slate-500">
                            {formatRelative(ord.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </AuroraCard>

            {/* Revenue by Category / City Gradient Bars */}
            <AuroraCard className="lg:col-span-4" glow="violet">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {rankTab === 'category' ? 'Revenue by category' : 'Revenue by city'}
                  </h2>
                  <p className="text-[11px] text-slate-400">Share of active sales</p>
                </div>

                <div className="inline-flex rounded-lg bg-white/[0.05] p-0.5 border border-white/[0.08] text-[10px]">
                  <button
                    type="button"
                    onClick={() => setRankTab('category')}
                    className={`rounded-md px-2 py-1 font-bold cursor-pointer ${
                      rankTab === 'category' ? 'bg-indigo-500/30 text-white' : 'text-slate-400'
                    }`}
                  >
                    Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setRankTab('city')}
                    className={`rounded-md px-2 py-1 font-bold cursor-pointer ${
                      rankTab === 'city' ? 'bg-indigo-500/30 text-white' : 'text-slate-400'
                    }`}
                  >
                    City
                  </button>
                </div>
              </div>

              {(rankTab === 'category' ? categories : geo).length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Sales breakdown appears once orders are placed.
                </p>
              ) : (
                <div className="space-y-3">
                  {(rankTab === 'category' ? categories : geo).slice(0, 5).map((item, idx) => {
                    const label = rankTab === 'category' ? item.category : item.city;
                    const barGrads = [
                      'from-indigo-400 via-violet-400 to-fuchsia-400',
                      'from-cyan-400 to-indigo-500',
                      'from-fuchsia-400 to-rose-400',
                      'from-emerald-400 to-cyan-400',
                      'from-amber-400 to-orange-500',
                    ];
                    return (
                      <div key={label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-200 truncate pr-2">
                            {label}
                          </span>
                          <span className="font-mono-tabular font-bold text-white shrink-0">
                            {item.sharePct}% · {formatPrice(item.revenue)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${barGrads[idx % barGrads.length]}`}
                            style={{ width: `${Math.max(6, item.sharePct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </AuroraCard>

            {/* Store Operations & Alerts Pulse (matches bottom-right telemetry card) */}
            <AuroraCard className="lg:col-span-3 flex flex-col justify-between" glow="cyan">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Activity className="h-4 w-4 text-cyan-300" />
                    Store Pulse
                  </h2>
                  <span className="rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                    Real-time
                  </span>
                </div>
                <p className="font-mono-tabular text-2xl font-black text-white">
                  {full.fulfillmentRate || 0}%{' '}
                  <span className="text-xs font-normal text-slate-400">fulfilled</span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 my-4 text-center">
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-2">
                  <p className="text-[9px] uppercase text-slate-400">UPI Live</p>
                  <p className="font-mono-tabular text-sm font-black text-cyan-300 mt-0.5">
                    {full.activePaymentSessions || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-2">
                  <p className="text-[9px] uppercase text-slate-400">Low Stock</p>
                  <p className="font-mono-tabular text-sm font-black text-amber-300 mt-0.5">
                    {full.lowStockCount || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-2">
                  <p className="text-[9px] uppercase text-slate-400">Out</p>
                  <p className="font-mono-tabular text-sm font-black text-rose-300 mt-0.5">
                    {full.outOfStockCount || 0}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <Link
                  to="/admin/inventory"
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-2 text-slate-200 transition"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <Boxes className="h-3.5 w-3.5 text-amber-300" />
                    Inventory Console
                  </span>
                  <AlertTriangle className="h-3.5 w-3.5 text-slate-400" />
                </Link>
                <Link
                  to="/admin/orders"
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-2 text-slate-200 transition"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <QrCode className="h-3.5 w-3.5 text-cyan-300" />
                    Verify UPI &amp; Orders
                  </span>
                  <span className="font-mono-tabular text-[10px] text-cyan-300">→</span>
                </Link>
              </div>
            </AuroraCard>
          </div>
        </>
      )}

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
