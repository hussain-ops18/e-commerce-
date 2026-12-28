import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const CITY_COORDS = {
  mumbai: [68, 52],
  delhi: [70, 42],
  'new delhi': [70, 42],
  bengaluru: [69, 59],
  bangalore: [69, 59],
  hyderabad: [70, 55],
  chennai: [71, 59],
  kolkata: [74, 48],
  pune: [68, 54],
  ahmedabad: [67, 48],
  jaipur: [68, 44],
  surat: [67, 50],
  lucknow: [71, 44],
  kochi: [69, 63],
  chandigarh: [69, 39],
  indore: [69, 49],
  london: [47, 29],
  'new york': [27, 36],
  sanfrancisco: [16, 38],
  singapore: [77, 65],
  dubai: [62, 47],
  tokyo: [86, 39],
  sydney: [88, 79],
};

function getCityPosition(cityName = '', index = 0) {
  const key = String(cityName || '')
    .trim()
    .toLowerCase();
  if (CITY_COORDS[key]) {
    return { x: CITY_COORDS[key][0], y: CITY_COORDS[key][1] };
  }
  // Deterministic spread over active map region for unlisted cities
  const hash = [...key].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + index * 17;
  return {
    x: 20 + (hash % 64),
    y: 28 + ((hash * 3) % 44),
  };
}

/**
 * Frosted Dark Aurora Glass Card container with optional ambient corner highlight.
 */
export function AuroraCard({
  children,
  className = '',
  glow = 'indigo',
  padding = 'p-5 sm:p-6',
}) {
  const glowStyles = {
    indigo: 'from-indigo-500/12 via-transparent to-cyan-500/10',
    cyan: 'from-cyan-400/14 via-transparent to-indigo-500/10',
    violet: 'from-fuchsia-500/12 via-transparent to-indigo-500/12',
    emerald: 'from-emerald-400/12 via-transparent to-cyan-500/10',
    rose: 'from-rose-500/14 via-transparent to-indigo-500/10',
    none: 'from-transparent to-transparent',
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#0B101E]/75 backdrop-blur-xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] ${padding} ${className}`}
    >
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${glowStyles[glow] || glowStyles.indigo} opacity-75`}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Sparkline KPI Card matching `admin_ui_ref.mp4` top metrics row.
 */
export function SparklineKpiCard({
  title,
  value,
  deltaPct,
  subtitle = 'vs previous period',
  icon: Icon,
  sparkline = [],
  accentColor = '#38BDF8',
  glow = 'indigo',
}) {
  const uid = useId().replace(/:/g, '');
  const points = sparkline.length >= 2 ? sparkline : [0, ...sparkline, Number(String(value).replace(/[^0-9.]/g, '')) || 1];
  const minV = Math.min(...points);
  const maxV = Math.max(...points, minV + 1);
  const w = 220;
  const h = 40;

  const coords = points.map((v, i) => ({
    x: (i / Math.max(1, points.length - 1)) * (w - 8) + 4,
    y: h - 6 - ((v - minV) / (maxV - minV)) * (h - 14),
  }));
  const dPath = coords
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${dPath} L ${coords[coords.length - 1].x.toFixed(1)} ${h} L ${coords[0].x.toFixed(1)} ${h} Z`;

  const hasDelta = deltaPct !== undefined && deltaPct !== null;
  const isUp = Number(deltaPct) >= 0;

  return (
    <AuroraCard glow={glow} padding="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300">
          {Icon && (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.06] border border-white/10 text-indigo-300">
              <Icon className="h-3.5 w-3.5" />
            </span>
          )}
          {title}
        </span>
        {hasDelta && (
          <span
            className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
              isUp
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                : 'bg-rose-500/15 text-rose-300 border border-rose-400/25'
            }`}
          >
            {isUp ? '▲' : '▼'} {Math.abs(Number(deltaPct))}%
          </span>
        )}
      </div>

      <p className="font-mono-tabular text-2xl sm:text-3xl font-black tracking-tight text-white">
        {value}
      </p>

      <div className="mt-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-9 overflow-visible">
          <defs>
            <linearGradient id={`spk-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill={`url(#spk-${uid})`} />
          <path
            d={dPath}
            fill="none"
            stroke={accentColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx={coords[coords.length - 1].x}
            cy={coords[coords.length - 1].y}
            r="3"
            fill={accentColor}
          />
        </svg>
      </div>

      <p className="text-[10px] font-medium text-slate-400 mt-1">{subtitle}</p>
    </AuroraCard>
  );
}

/**
 * Glowing Circular Progress Ring matching Today Live card in `00:01.500`.
 */
export function CircularGoalRing({ percent = 0, label = 'of daily goal', size = 112 }) {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#818CF8" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#ring-${uid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-tabular text-xl font-black text-white leading-none">
          {Math.round(clamped)}%
        </span>
        <span className="text-[9px] text-slate-400 mt-1">{label}</span>
      </div>
    </div>
  );
}

/**
 * Interactive Multi-Series Smooth SVG Area/Line Chart.
 */
export function SmoothAreaChart({
  data = [],
  series = [{ key: 'revenue', label: 'Revenue', color: '#38BDF8', fill: true }],
  valueFormatter = (v) => String(v),
  height = 200,
}) {
  const uid = useId().replace(/:/g, '');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const w = 680;
  const h = height;
  const padX = 16;
  const padY = 20;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const allVals = [];
  for (const row of data) {
    for (const s of series) {
      allVals.push(Number(row?.[s.key] || 0));
    }
  }
  const maxVal = Math.max(1, ...allVals);

  const computedSeries = useMemo(() => {
    const count = data.length;
    if (count === 0) return [];
    return series.map((s) => {
      const pts = data.map((row, idx) => {
        const x = count === 1 ? padX + plotW / 2 : padX + (idx / (count - 1)) * plotW;
        const val = Number(row?.[s.key] || 0);
        const y = padY + plotH - (val / maxVal) * plotH;
        return { x, y, val, label: row.label, orders: row.orders, date: row.date };
      });
      const linePath = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      const baseY = (padY + plotH).toFixed(1);
      const areaPath =
        pts.length > 1
          ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`
          : '';
      return { ...s, pts, linePath, areaPath };
    });
  }, [data, series, maxVal, plotW, plotH]);

  const hoveredRow = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-slate-300 font-semibold">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>

        {hoveredRow ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 font-mono-tabular text-[11px] text-white">
            <span className="text-slate-300">{hoveredRow.label}:</span>
            {series.map((s) => (
              <span key={s.key} style={{ color: s.color }} className="font-bold">
                {s.label} {valueFormatter(hoveredRow[s.key] || 0)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-slate-500">Hover chart points for exact figures</span>
        )}
      </div>

      {data.length === 0 ? (
        <p className="py-16 text-center text-xs text-slate-500">No data points in this range yet.</p>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" style={{ height }}>
          <defs>
            {computedSeries.map((s) => (
              <linearGradient key={s.key} id={`grad-${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.30" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
              </linearGradient>
            ))}
          </defs>

          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const gy = padY + plotH * (1 - frac);
            return (
              <line
                key={frac}
                x1={padX}
                y1={gy}
                x2={w - padX}
                y2={gy}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="4 4"
              />
            );
          })}

          {computedSeries.map((s) => (
            <g key={s.key}>
              {s.fill !== false && s.areaPath && (
                <path d={s.areaPath} fill={`url(#grad-${uid}-${s.key})`} />
              )}
              {s.linePath && (
                <path
                  d={s.linePath}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          ))}

          {hoveredIdx !== null && computedSeries[0]?.pts[hoveredIdx] && (
            <line
              x1={computedSeries[0].pts[hoveredIdx].x}
              y1={padY}
              x2={computedSeries[0].pts[hoveredIdx].x}
              y2={padY + plotH}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
          )}

          {data.map((_, idx) => {
            const firstPt = computedSeries[0]?.pts[idx];
            if (!firstPt) return null;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={firstPt.x - plotW / Math.max(2, data.length * 2)}
                  y={0}
                  width={plotW / Math.max(1, data.length)}
                  height={h}
                  fill="transparent"
                />
                {computedSeries.map((s) => {
                  const pt = s.pts[idx];
                  if (!pt) return null;
                  const active = hoveredIdx === idx;
                  return (
                    <circle
                      key={s.key}
                      cx={pt.x}
                      cy={pt.y}
                      r={active ? 5.5 : pt.val > 0 ? 2.5 : 0}
                      fill={active ? '#fff' : s.color}
                      stroke={s.color}
                      strokeWidth={active ? 2 : 0}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/**
 * Multi-Segment Donut Chart Card matching Finance & Devices cards in `admin_ui_ref.mp4`.
 */
export function DonutChartCard({ title, centerLabel = 'Total', centerValue, segments = [] }) {
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.value) || 0), 0);
  const size = 124;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;

  let offsetAcc = 0;
  const arcs = segments.map((s) => {
    const val = Math.max(0, Number(s.value) || 0);
    const pct = total > 0 ? val / total : 0;
    const len = pct * circ;
    const offset = -offsetAcc;
    offsetAcc += len;
    return { ...s, len, offset, pct: Math.round(pct * 100) };
  });

  return (
    <div className="space-y-4">
      {title && <h3 className="text-sm font-bold text-white">{title}</h3>}
      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={stroke}
            />
            {arcs.map(
              (a) =>
                a.len > 0 && (
                  <circle
                    key={a.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={a.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${a.len} ${circ}`}
                    strokeDashoffset={a.offset}
                  />
                )
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-[9px] uppercase tracking-wider text-slate-400">{centerLabel}</span>
            <span className="font-mono-tabular text-sm font-black text-white leading-tight">
              {centerValue}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2 text-[11px]">
          {arcs.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-300 truncate">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
              <span className="font-mono-tabular font-bold text-white shrink-0">
                {s.displayValue ?? s.value}{' '}
                <span className="text-slate-400 font-normal">({s.pct}%)</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Stylized Glowing Dot-Grid Map plotting real customer shipping cities (`00:03.000`).
 */
export function GeoCityPulseMap({ cities = [], valueFormatter = (v) => String(v) }) {
  const [activeCity, setActiveCity] = useState(null);

  const dots = useMemo(() => {
    const pts = [];
    for (let row = 0; row < 12; row += 1) {
      for (let col = 0; col < 28; col += 1) {
        // Organic continent mask pattern across the 28x12 matrix
        const onAmericas = col >= 4 && col <= 9 && row >= 2 && row <= 9 && !(row > 5 && col < 6);
        const onEurasia = col >= 12 && col <= 24 && row >= 1 && row <= 7 && !(row === 1 && col < 15);
        const onIndiaAfrica = col >= 13 && col <= 20 && row >= 5 && row <= 9 && (col <= 16 || col >= 18);
        const onAus = col >= 22 && col <= 25 && row >= 8 && row <= 10;
        if (onAmericas || onEurasia || onIndiaAfrica || onAus) {
          pts.push({ col, row, x: (col / 27) * 92 + 4, y: (row / 11) * 82 + 9 });
        }
      }
    }
    return pts;
  }, []);

  return (
    <div className="relative h-56 w-full rounded-xl bg-[#070B16]/80 border border-white/[0.06] overflow-hidden">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        {dots.map((d) => (
          <circle
            key={`${d.col}-${d.row}`}
            cx={d.x}
            cy={d.y}
            r="0.55"
            fill="rgba(148,163,184,0.22)"
          />
        ))}
      </svg>

      {cities.map((c, idx) => {
        const pos = getCityPosition(c.city, idx);
        return (
          <button
            key={`${c.city}-${idx}`}
            type="button"
            onMouseEnter={() => setActiveCity(c)}
            onMouseLeave={() => setActiveCity(null)}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
            aria-label={c.city}
          >
            <span className="absolute -inset-2.5 rounded-full bg-fuchsia-500/35 blur-sm animate-pulse" />
            <span className="relative block h-2.5 w-2.5 rounded-full bg-amber-300 ring-4 ring-fuchsia-500/35 shadow-lg" />
          </button>
        );
      })}

      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 text-amber-300" />
          {activeCity
            ? `${activeCity.city}${activeCity.state ? `, ${activeCity.state}` : ''} · ${activeCity.orders} orders (${valueFormatter(activeCity.revenue)})`
            : cities.length > 0
              ? `${cities.length} active shipping cities tracked from real orders`
              : 'Shipping hotspots appear as orders come in'}
        </span>
        <span className="hidden sm:inline font-mono-tabular text-slate-500">Live Order Geo</span>
      </div>
    </div>
  );
}

/**
 * Shimmering Dark Glass Skeleton matching the intro reveal animation of `admin_ui_ref.mp4`.
 */
export function AuroraSkeletonLayout() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-2xl border border-white/[0.07] admin-skeleton-shimmer"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 h-64 rounded-2xl border border-white/[0.07] admin-skeleton-shimmer" />
        <div className="lg:col-span-4 h-64 rounded-2xl border border-white/[0.07] admin-skeleton-shimmer" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-48 rounded-2xl border border-white/[0.07] admin-skeleton-shimmer"
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Global Admin ⌘K Command Palette for quick navigation across sections & data.
 */
export function AdminCommandPalette({ open, onClose, routes = [] }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matches = routes.filter(
    (r) => !q || r.label.toLowerCase().includes(q) || r.hint?.toLowerCase().includes(q)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm pt-20 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0B101E] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-indigo-300" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to Analytics, Inventory, Products, Orders, CRM..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {matches.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  navigate(item.to);
                  setQuery('');
                  onClose();
                }}
                className="w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs hover:bg-indigo-500/20 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-semibold text-white">
                  {Icon && <Icon className="h-4 w-4 text-indigo-300" />}
                  {item.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            );
          })}
          {matches.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500">No matching admin section.</p>
          )}
        </div>
      </div>
    </div>
  );
}
