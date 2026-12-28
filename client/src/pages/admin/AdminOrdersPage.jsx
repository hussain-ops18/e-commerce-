import { CheckCircle2, FileText, QrCode, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuroraCard, AuroraSkeletonLayout } from '../../components/admin/AdminAuroraUi';
import { InvoiceModal } from '../../components/common/InvoiceModal';
import { ordersApi } from '../../services/api';

const STATUS_OPTIONS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_STATUS_OPTIONS = ['pending', 'verification_pending', 'paid', 'failed', 'refunded'];

export function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState('');
  const [confirmingSession, setConfirmingSession] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const [data, sessionData] = await Promise.all([
        ordersApi.adminList({ status: statusFilter, q: search }),
        ordersApi.listActivePaymentSessions(),
      ]);
      setOrders(data.orders || []);
      setActiveSessions(sessionData.sessions || []);

      const map = {};
      for (const ord of data.orders || []) {
        map[ord._id] = {
          status: ord.status,
          paymentStatus: ord.paymentStatus,
          note: '',
        };
      }
      setDrafts(map);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleUpdate(orderId) {
    const draft = drafts[orderId];
    if (!draft) return;
    setSavingId(orderId);
    try {
      await ordersApi.adminUpdateStatus(orderId, draft);
      await loadOrders();
    } catch {
      // Ignore
    } finally {
      setSavingId('');
    }
  }

  async function handleConfirmSession(sessionId) {
    setConfirmingSession(sessionId);
    try {
      await ordersApi.confirmPaymentSession(sessionId, sessionId);
      await loadOrders();
    } catch {
      // Ignore
    } finally {
      setConfirmingSession('');
    }
  }

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Orders &amp; Invoices ({orders.length})
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Fulfillment pipeline, live UPI payment sessions &amp; visual tax invoices
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] px-4 py-2 font-bold uppercase text-white cursor-pointer transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Live UPI Auto-Checkout Sessions */}
      {activeSessions.length > 0 && (
        <AuroraCard glow="cyan" className="space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-amber-300" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Live UPI Payment Sessions ({activeSessions.length})
            </h2>
          </div>
          <div className="space-y-2.5">
            {activeSessions.map((sess) => (
              <div
                key={sess.sessionId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.05] border border-white/[0.08] px-4 py-3"
              >
                <div>
                  <p className="font-mono-tabular font-bold text-amber-300">
                    {sess.sessionId} · {sess.currencySymbol}
                    {sess.amount}
                  </p>
                  <p className="text-slate-300">
                    Customer: {sess.user?.name || 'Guest'} ({sess.user?.email}) · UPI: {sess.upiId}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={confirmingSession === sess.sessionId}
                  onClick={() => handleConfirmSession(sess.sessionId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white px-4 py-2 font-bold uppercase cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {confirmingSession === sess.sessionId
                    ? 'Confirming...'
                    : 'Confirm Paid & Complete Order'}
                </button>
              </div>
            ))}
          </div>
        </AuroraCard>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, customer name, or UTR..."
            className="w-full rounded-xl border border-white/[0.1] bg-[#0B101E] pl-10 pr-4 py-2 text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', ...STATUS_OPTIONS].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                statusFilter === st
                  ? 'bg-indigo-500 text-white'
                  : 'bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <AuroraSkeletonLayout />
      ) : orders.length === 0 ? (
        <AuroraCard className="p-12 text-center text-slate-400" glow="none">
          No orders match this filter.
        </AuroraCard>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const draft = drafts[ord._id] || {
              status: ord.status,
              paymentStatus: ord.paymentStatus,
              note: '',
            };
            return (
              <AuroraCard key={ord._id} glow="indigo" className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-sm font-black text-white">
                        {ord.orderNumber}
                      </span>
                      <span className="rounded-full bg-white/[0.08] border border-white/[0.1] px-2.5 py-0.5 font-bold uppercase text-indigo-200">
                        {ord.paymentMethod.toUpperCase()}
                      </span>
                      {ord.upiTransactionRef && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-200 px-2.5 py-0.5 font-mono-tabular font-bold">
                          <QrCode className="h-3 w-3" />
                          UTR: {ord.upiTransactionRef}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-300 mt-1">
                      <strong className="text-white">{ord.shippingAddress?.fullName}</strong> ·{' '}
                      {ord.shippingAddress?.phone} · {ord.shippingAddress?.street},{' '}
                      {ord.shippingAddress?.city}, {ord.shippingAddress?.state}{' '}
                      {ord.shippingAddress?.postalCode}
                    </p>
                  </div>

                  <div className="text-right space-y-1.5">
                    <p className="font-mono-tabular text-lg font-black text-white">
                      {ord.currencySymbol}
                      {ord.totalAmount}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(ord.createdAt).toLocaleString()}
                    </p>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(ord)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-400 text-[#141210] hover:bg-white px-3 py-1 text-[10px] font-black uppercase cursor-pointer transition"
                    >
                      <FileText className="h-3 w-3" />
                      View Invoice
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ord.items.map((item, idx) => (
                    <span
                      key={`${item.product}-${idx}`}
                      className="rounded-xl bg-white/[0.06] border border-white/[0.08] px-3 py-1 font-semibold text-slate-200"
                    >
                      {item.quantity}× {item.name}
                      {(item.selectedSize || item.selectedColor) &&
                        ` (${[item.selectedSize, item.selectedColor].filter(Boolean).join(' / ')})`}
                    </span>
                  ))}
                  {ord.bundles?.map((b, idx) => (
                    <span
                      key={`${b.bundleId}-${idx}`}
                      className="rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 px-3 py-1 font-bold"
                    >
                      {b.products.length}-Pack ({b.products.map((p) => p.name).join(', ')})
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 items-end">
                  <div className="sm:col-span-3">
                    <label className="block font-bold uppercase text-[10px] text-slate-400 mb-1">
                      Tracking Status
                    </label>
                    <select
                      value={draft.status}
                      disabled={ord.status === 'Cancelled'}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [ord._id]: { ...draft, status: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-2 font-bold text-white"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block font-bold uppercase text-[10px] text-slate-400 mb-1">
                      Payment Status
                    </label>
                    <select
                      value={draft.paymentStatus}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [ord._id]: { ...draft, paymentStatus: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-2 font-bold uppercase text-white"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((ps) => (
                        <option key={ps} value={ps}>
                          {ps.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block font-bold uppercase text-[10px] text-slate-400 mb-1">
                      Tracking Note (visible to customer)
                    </label>
                    <input
                      value={draft.note}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [ord._id]: { ...draft, note: e.target.value },
                        }))
                      }
                      placeholder="e.g. Dispatched via Delhivery #AWB123"
                      className="w-full rounded-xl border border-white/[0.12] bg-[#0B101E] px-3 py-2 text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      disabled={savingId === ord._id}
                      onClick={() => handleUpdate(ord._id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-emerald-500 hover:to-emerald-500 text-white py-2.5 px-4 font-bold uppercase transition cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {savingId === ord._id ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              </AuroraCard>
            );
          })}
        </div>
      )}

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
