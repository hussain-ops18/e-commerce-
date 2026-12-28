import {
  Activity,
  BarChart3,
  Calendar,
  Download,
  IndianRupee,
  PackageCheck,
  QrCode,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AuroraCard,
  AuroraSkeletonLayout,
  DonutChartCard,
  SmoothAreaChart,
  SparklineKpiCard,
} from '../../components/admin/AdminAuroraUi';
import { ProductThumbnail } from '../../components/common/ProductThumbnail';
import { useSettings } from '../../context/SettingsContext';
import { adminApi } from '../../services/api';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function yesterdayIso() {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function AdminAnalyticsPage() {
  const { formatPrice } = useSettings();
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredHour, setHoveredHour] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAnalytics({ date: selectedDate, range });
      setData(res);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, [selectedDate, range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const day = data?.dayAnalysis?.summary || {};
  const hourly = data?.dayAnalysis?.hourlySeries || [];
  const full = data?.fullAnalysis?.summary || {};
  const spark = data?.fullAnalysis?.sparklines || {};
  const dailySeries = useMemo(() => data?.fullAnalysis?.dailySeries || [], [data]);
  const categories = data?.fullAnalysis?.categoryBreakdown || [];
  const costBreakdown = data?.fullAnalysis?.costBreakdown || {};
  const payment = data?.fullAnalysis?.paymentBreakdown || {
    cod: { count: 0, revenue: 0 },
    upi: { count: 0, revenue: 0 },
  };
  const statusBreakdown = data?.fullAnalysis?.statusBreakdown || {};
  const topProducts = data?.fullAnalysis?.topProducts || [];

  const maxHourRev = Math.max(1, ...hourly.map((h) => h.revenue || 0));
  const maxCatRev = Math.max(1, ...categories.map((c) => c.revenue || 0));

  const dayCodPct =
    day.revenue > 0 ? Math.round(((day.codRevenue || 0) / day.revenue) * 100) : 0;
  const dayUpiPct = day.revenue > 0 ? 100 - dayCodPct : 0;

  function handleExportCsv() {
    const headers = ['Date', 'Active Orders', 'Revenue', 'Est. Cost', 'Est. Profit'];
    const rows = dailySeries.map((d) =>
      [d.date, d.orders, d.revenue, d.cost || 0, d.profit || 0].map(csvEscape).join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-analytics-${range}-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 text-xs">
      {/* Header matching `00:05.000` */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Finance &amp; Day Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Revenue, cost breakdown, margins, unit economics &amp; daily hourly pulse
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white/[0.05] p-1 border border-white/[0.08]">
            {[
              { id: '7d', label: '7D' },
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
              { id: 'all', label: 'ALL' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded-lg px-3 py-1 font-bold uppercase cursor-pointer transition ${
                  range === opt.id
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!dailySeries.length}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 font-bold text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {loading && !data ? (
        <AuroraSkeletonLayout />
      ) : (
        <>
          {/* ROW 1: Multi-Curve Revenue vs Cost & Profit (`8 cols`) + 2x2 KPIs (`4 cols`) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-8" glow="indigo">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-white">Revenue vs Cost &amp; Profit</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="font-mono-tabular text-xl font-black text-white">
                      +{formatPrice(full.estimatedProfit || 0)}
                    </span>
                    <span className="text-[11px] text-slate-400">net margin in period</span>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      {costBreakdown.marginRatePct || 0}% margin
                    </span>
                  </div>
                </div>
              </div>

              <SmoothAreaChart
                data={dailySeries}
                series={[
                  { key: 'revenue', label: 'Revenue', color: '#38BDF8', fill: true },
                  { key: 'cost', label: 'Est. Cost', color: '#FB7185', fill: true },
                  { key: 'profit', label: 'Net Margin', color: '#34D399', fill: false },
                ]}
                valueFormatter={formatPrice}
                height={220}
              />
            </AuroraCard>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3.5">
              <SparklineKpiCard
                title="Net Revenue"
                value={formatPrice(full.netRevenue || 0)}
                deltaPct={full.periodDeltas?.revenuePct}
                subtitle="active period"
                icon={IndianRupee}
                sparkline={spark.revenue}
                accentColor="#38BDF8"
                glow="cyan"
              />
              <SparklineKpiCard
                title="Est. Cost"
                value={formatPrice(full.estimatedCost || 0)}
                subtitle="ex-margin base"
                icon={ShoppingBag}
                sparkline={dailySeries.slice(-10).map((d) => d.cost || 0)}
                accentColor="#FB7185"
                glow="rose"
              />
              <SparklineKpiCard
                title="Collected UPI"
                value={formatPrice(full.collectedRevenue || 0)}
                subtitle={`Pending: ${formatPrice(full.pendingUpiRevenue || 0)}`}
                icon={QrCode}
                sparkline={spark.profit}
                accentColor="#C084FC"
                glow="violet"
              />
              <SparklineKpiCard
                title="Avg Order"
                value={formatPrice(full.aov || 0)}
                subtitle={`${full.fulfillmentRate || 0}% fulfilled`}
                icon={PackageCheck}
                sparkline={spark.orders}
                accentColor="#34D399"
                glow="emerald"
              />
            </div>
          </div>

          {/* ROW 2: Where Revenue Goes Donut + Category Bars + Unit Economics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-4" glow="cyan">
              <DonutChartCard
                title="Where revenue goes"
                centerLabel="Net Rev"
                centerValue={formatPrice(full.netRevenue || 0)}
                segments={[
                  {
                    label: 'Product Cost',
                    value: costBreakdown.productCost || 0,
                    displayValue: formatPrice(costBreakdown.productCost || 0),
                    color: '#38BDF8',
                  },
                  {
                    label: 'Net Margin',
                    value: costBreakdown.netMargin || 0,
                    displayValue: formatPrice(costBreakdown.netMargin || 0),
                    color: '#34D399',
                  },
                  {
                    label: 'Shipping',
                    value: costBreakdown.shippingFees || 0,
                    displayValue: formatPrice(costBreakdown.shippingFees || 0),
                    color: '#818CF8',
                  },
                  {
                    label: 'Bundle Disc.',
                    value: costBreakdown.discounts || 0,
                    displayValue: formatPrice(costBreakdown.discounts || 0),
                    color: '#FB7185',
                  },
                ]}
              />
            </AuroraCard>

            <AuroraCard className="lg:col-span-4" glow="violet">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <BarChart3 className="h-4 w-4 text-fuchsia-300" />
                  Category Breakdown
                </h3>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {full.totalUnitsSold || 0} units
                </span>
              </div>

              {categories.length === 0 ? (
                <p className="py-10 text-center text-slate-500">No category sales yet.</p>
              ) : (
                <div className="space-y-3">
                  {categories.slice(0, 4).map((c, idx) => {
                    const colors = [
                      'from-cyan-400 to-indigo-500',
                      'from-fuchsia-400 to-purple-500',
                      'from-emerald-400 to-cyan-400',
                      'from-amber-400 to-rose-500',
                    ];
                    return (
                      <div key={c.category} className="space-y-1">
                        <div className="flex justify-between font-bold text-slate-200">
                          <span>
                            {c.category}{' '}
                            <span className="text-slate-400 font-normal">({c.units})</span>
                          </span>
                          <span className="font-mono-tabular text-white">
                            {formatPrice(c.revenue)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${colors[idx % colors.length]}`}
                            style={{
                              width: `${Math.max(6, Math.round((c.revenue / maxCatRev) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-4 mt-4 border-t border-white/[0.08] text-[11px]">
                <div className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="text-slate-400 uppercase font-bold text-[10px]">UPI Sales</span>
                  <p className="font-mono-tabular font-black text-white mt-0.5">
                    {payment.upi?.count || 0} · {formatPrice(payment.upi?.revenue || 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="text-slate-400 uppercase font-bold text-[10px]">COD Sales</span>
                  <p className="font-mono-tabular font-black text-white mt-0.5">
                    {payment.cod?.count || 0} · {formatPrice(payment.cod?.revenue || 0)}
                  </p>
                </div>
              </div>
            </AuroraCard>

            <AuroraCard className="lg:col-span-4 space-y-4" glow="emerald">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Unit economics</h3>
                  <p className="text-[11px] text-slate-400">Per-buyer &amp; per-order averages</p>
                </div>
                <span className="font-mono-tabular text-xs font-black text-emerald-300">
                  {formatPrice(costBreakdown.revPerBuyer || 0)} / buyer
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden flex">
                <div
                  className="bg-cyan-400 h-full"
                  style={{ width: `${100 - Math.min(90, costBreakdown.marginRatePct || 20)}%` }}
                />
                <div
                  className="bg-emerald-400 h-full"
                  style={{ width: `${Math.min(90, costBreakdown.marginRatePct || 20)}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
                  <p className="text-[10px] text-slate-400">Rev per buyer</p>
                  <p className="font-mono-tabular text-base font-black text-white mt-0.5">
                    {formatPrice(costBreakdown.revPerBuyer || 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
                  <p className="text-[10px] text-slate-400">Est. cost / order</p>
                  <p className="font-mono-tabular text-base font-black text-white mt-0.5">
                    {formatPrice(costBreakdown.avgCostPerOrder || 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
                  <p className="text-[10px] text-slate-400">Operating margin</p>
                  <p className="font-mono-tabular text-base font-black text-emerald-300 mt-0.5">
                    {costBreakdown.marginRatePct || 0}%
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3">
                  <p className="text-[10px] text-slate-400">Repeat rate</p>
                  <p className="font-mono-tabular text-base font-black text-indigo-300 mt-0.5">
                    {full.repeatRate || 0}%
                  </p>
                </div>
              </div>
            </AuroraCard>
          </div>

          {/* ROW 3: Interactive Day Analysis Studio + Order Pipeline & Top Sellers */}
          <AuroraCard glow="indigo">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4 mb-5">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-cyan-300">
                  DAILY HOURLY PULSE
                </p>
                <h2 className="text-lg font-extrabold text-white">
                  Day Analysis · {selectedDate}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayIso())}
                  className={`rounded-xl px-3.5 py-1.5 font-bold uppercase cursor-pointer transition ${
                    selectedDate === todayIso()
                      ? 'bg-indigo-500 text-white'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(yesterdayIso())}
                  className={`rounded-xl px-3.5 py-1.5 font-bold uppercase cursor-pointer transition ${
                    selectedDate === yesterdayIso()
                      ? 'bg-indigo-500 text-white'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                  }`}
                >
                  Yesterday
                </button>
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] border border-white/[0.1] px-3 py-1.5">
                  <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                    className="bg-transparent text-white font-mono-tabular font-bold focus:outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
            </div>

            {/* Day KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5">
                <p className="text-[10px] uppercase text-slate-400">Day Revenue</p>
                <p className="font-mono-tabular text-xl font-black text-cyan-300 mt-1">
                  {formatPrice(day.revenue || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5">
                <p className="text-[10px] uppercase text-slate-400">Est. Margin</p>
                <p className="font-mono-tabular text-xl font-black text-emerald-300 mt-1">
                  {formatPrice(day.estimatedProfit || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5">
                <p className="text-[10px] uppercase text-slate-400">Day Orders</p>
                <p className="font-mono-tabular text-xl font-black text-white mt-1">
                  {day.ordersCount || 0}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5">
                <p className="text-[10px] uppercase text-slate-400">Units Sold</p>
                <p className="font-mono-tabular text-xl font-black text-white mt-1">
                  {day.unitsSold || 0}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3.5">
                <p className="text-[10px] uppercase text-slate-400">Day AOV</p>
                <p className="font-mono-tabular text-xl font-black text-white mt-1">
                  {formatPrice(day.aov || 0)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-cyan-300" />
                    24-Hour Hourly Revenue &amp; Orders
                  </span>
                  {hoveredHour ? (
                    <span className="font-mono-tabular text-[11px] text-cyan-300">
                      {hoveredHour.label}: {hoveredHour.orders} orders ·{' '}
                      {formatPrice(hoveredHour.revenue)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500">Hover any hour bar</span>
                  )}
                </div>

                <div className="h-32 flex items-end gap-1 pt-2">
                  {hourly.map((h) => {
                    const heightPct =
                      h.revenue > 0 ? Math.max(10, Math.round((h.revenue / maxHourRev) * 100)) : 5;
                    return (
                      <div
                        key={h.hour}
                        onMouseEnter={() => setHoveredHour(h)}
                        onMouseLeave={() => setHoveredHour(null)}
                        className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                      >
                        <div
                          className={`w-full rounded-t transition-all ${
                            h.revenue > 0
                              ? 'bg-gradient-to-t from-indigo-500 to-cyan-300 group-hover:from-fuchsia-400 group-hover:to-white'
                              : 'bg-white/[0.07]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between font-mono-tabular text-[9px] text-slate-500">
                  <span>00:00</span>
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>23:00</span>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 flex flex-col justify-between space-y-3">
                <div>
                  <p className="font-bold uppercase tracking-wider text-slate-200 mb-3">
                    Day Payment Split
                  </p>
                  <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex">
                    {dayUpiPct > 0 && (
                      <div className="bg-cyan-400 h-full" style={{ width: `${dayUpiPct}%` }} />
                    )}
                    {dayCodPct > 0 && (
                      <div className="bg-emerald-400 h-full" style={{ width: `${dayCodPct}%` }} />
                    )}
                  </div>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                      UPI ({day.upiOrders || 0} orders)
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {formatPrice(day.upiRevenue || 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      COD ({day.codOrders || 0} orders)
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {formatPrice(day.codRevenue || 0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </AuroraCard>

          {/* ROW 4: Order Pipeline & Top Sellers */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AuroraCard className="lg:col-span-4" glow="violet">
              <h3 className="text-sm font-bold text-white mb-3">Order Pipeline</h3>
              <div className="space-y-2">
                {Object.entries(statusBreakdown).map(([st, count]) => (
                  <div
                    key={st}
                    className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-white/[0.06] px-3.5 py-2 font-semibold text-slate-200"
                  >
                    <span>{st}</span>
                    <span className="font-mono-tabular rounded-full bg-white/10 px-2.5 py-0.5 text-white font-bold">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </AuroraCard>

            <AuroraCard className="lg:col-span-8" glow="indigo">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-cyan-300" />
                  Top Selling Products
                </h3>
                <span className="text-[11px] text-slate-400">By period revenue</span>
              </div>

              {topProducts.length === 0 ? (
                <p className="py-10 text-center text-slate-500">No product sales recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {topProducts.map((tp, idx) => (
                    <div
                      key={tp.productId}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/[0.06] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-tabular font-black text-slate-500 w-5">
                          #{idx + 1}
                        </span>
                        <div
                          className="h-10 w-10 shrink-0 rounded-xl p-1 flex items-center justify-center"
                          style={{ backgroundColor: tp.accentColor || '#B91C1C' }}
                        >
                          <ProductThumbnail
                            src={tp.imageUrl}
                            hasModel={Boolean(tp.model3dUrl)}
                            alt={tp.name}
                            className="h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-white truncate">{tp.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {tp.category}
                            {tp.topVariants?.length > 0 && ` · Top: ${tp.topVariants.join(', ')}`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-tabular font-black text-sm text-white">
                          {formatPrice(tp.revenue)}
                        </p>
                        <p className="text-[11px] font-semibold text-cyan-300">
                          {tp.unitsSold} units sold
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AuroraCard>
          </div>
        </>
      )}
    </div>
  );
}
