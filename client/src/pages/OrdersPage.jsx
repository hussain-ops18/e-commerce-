import { CheckCircle2, Clock, FileText, Package, Truck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { ordersApi } from '../services/api';
import { InvoiceModal } from '../components/common/InvoiceModal';
import { ProductThumbnail } from '../components/common/ProductThumbnail';

const ORDER_STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

const STATUS_BADGE = {
  Pending: 'bg-amber-100 text-amber-900',
  Confirmed: 'bg-sky-100 text-sky-900',
  Processing: 'bg-indigo-100 text-indigo-900',
  Shipped: 'bg-purple-100 text-purple-900',
  Delivered: 'bg-emerald-100 text-emerald-900',
  Cancelled: 'bg-red-100 text-red-800',
};

export function TrackingTimeline({ status, trackingHistory = [] }) {
  const isCancelled = status === 'Cancelled';
  const currentStepIdx = ORDER_STEPS.indexOf(status);

  return (
    <div className="space-y-6">
      {!isCancelled ? (
        <div className="grid grid-cols-5 gap-2">
          {ORDER_STEPS.map((step, idx) => {
            const done = idx <= currentStepIdx;
            return (
              <div key={step} className="flex flex-col items-center text-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold mb-1.5 transition ${
                    done ? 'bg-[#15803D] text-white' : 'bg-black/10 text-black/40'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                    done ? 'text-[#141210]' : 'text-black/40'
                  }`}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-red-800 text-xs font-bold">
          <XCircle className="h-5 w-5 shrink-0" />
          This order has been cancelled.
        </div>
      )}

      <div className="border-l-2 border-black/15 pl-4 space-y-4">
        {[...trackingHistory].reverse().map((entry, idx) => (
          <div key={`${entry.status}-${idx}`} className="relative">
            <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#141210]" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider">{entry.status}</span>
              <span className="font-mono-tabular text-[11px] text-black/50">
                {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
            {entry.note && <p className="text-xs text-black/70 mt-0.5">{entry.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrdersPage() {
  const { id } = useParams();
  const { formatPrice } = useSettings();
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (id) {
        const data = await ordersApi.get(id);
        setSelectedOrder(data.order);
      } else {
        const data = await ordersApi.myOrders();
        setOrders(data.orders || []);
      }
    } catch {
      setSelectedOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCancel(orderId) {
    setCancelling(true);
    try {
      const data = await ordersApi.cancel(orderId, 'Cancelled by customer');
      setSelectedOrder(data.order);
    } catch {
      // Ignore
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] pt-32 flex justify-center">
        <span className="font-mono-tabular text-xs uppercase tracking-widest text-black/55">
          Loading orders...
        </span>
      </div>
    );
  }

  if (id) {
    if (!selectedOrder) {
      return (
        <div className="min-h-screen bg-[#F5F0E8] pt-32 text-center px-6">
          <h1 className="font-display text-4xl font-black uppercase mb-3">Order Not Found</h1>
          <Link to="/orders" className="underline text-xs font-bold uppercase">
            Back to My Orders
          </Link>
        </div>
      );
    }

    const sym = selectedOrder.currencySymbol || '₹';
    return (
      <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link to="/orders" className="text-xs font-bold uppercase text-black/55 hover:text-black">
                ← All My Orders
              </Link>
              <h1 className="font-display text-4xl sm:text-6xl font-black uppercase mt-1">
                {selectedOrder.orderNumber}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider ${
                  STATUS_BADGE[selectedOrder.status] || 'bg-black/10'
                }`}
              >
                {selectedOrder.status}
              </span>
              <button
                type="button"
                onClick={() => setInvoiceOrder(selectedOrder)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#141210] text-white hover:bg-[#B91C1C] px-4 py-1.5 text-xs font-bold uppercase transition cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                View Invoice
              </button>
              {selectedOrder.status === 'Pending' && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => handleCancel(selectedOrder._id)}
                  className="rounded-full border border-red-300 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white px-4 py-1.5 text-xs font-bold uppercase transition cursor-pointer"
                >
                  {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs">
            <h2 className="font-display text-2xl font-black uppercase mb-5 flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Live Order Tracking
            </h2>
            <TrackingTimeline
              status={selectedOrder.status}
              trackingHistory={selectedOrder.trackingHistory}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white border border-black/10 p-6 shadow-xs space-y-3">
              <h3 className="font-display text-2xl font-black uppercase">Items</h3>
              {selectedOrder.items.map((item, i) => (
                <div key={`${item.product}-${i}`} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <ProductThumbnail
                      src={item.imageUrl}
                      hasModel={Boolean(item.model3dUrl)}
                      alt={item.name}
                      badgeClassName="text-[#141210]"
                      className="h-10 w-10 rounded-lg object-contain bg-[#F5F0E8] p-1"
                    />
                    <div>
                      <p className="font-bold">{item.name}</p>
                      <p className="text-black/55">
                        Qty: {item.quantity}
                        {(item.selectedSize || item.selectedColor) &&
                          ` · ${[
                            item.selectedSize ? `Size: ${item.selectedSize}` : '',
                            item.selectedColor ? `Color: ${item.selectedColor}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}`}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular font-bold">
                    {sym}
                    {item.price * item.quantity}
                  </span>
                </div>
              ))}

              {selectedOrder.bundles?.map((b, i) => (
                <div key={`${b.bundleId}-${i}`} className="rounded-2xl bg-[#141210] text-white p-3 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>Custom {b.products?.length}-Pack</span>
                    <span className="font-mono-tabular">
                      {sym}
                      {b.bundleTotal}
                    </span>
                  </div>
                  <p className="text-white/60 mt-1">
                    {b.products.map((p) => p.name).join(' · ')}
                  </p>
                </div>
              ))}

              <div className="border-t border-black/10 pt-3 space-y-1 text-xs">
                <div className="flex justify-between text-black/60">
                  <span>Subtotal</span>
                  <span>
                    {sym}
                    {selectedOrder.subtotal}
                  </span>
                </div>
                {selectedOrder.bundleDiscount > 0 && (
                  <div className="flex justify-between text-[#15803D] font-bold">
                    <span>Bundle Savings</span>
                    <span>
                      -{sym}
                      {selectedOrder.bundleDiscount}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-black/60">
                  <span>Shipping</span>
                  <span>
                    {selectedOrder.shippingFee === 0
                      ? 'FREE'
                      : `${sym}${selectedOrder.shippingFee}`}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black pt-1">
                  <span>Total</span>
                  <span>
                    {sym}
                    {selectedOrder.totalAmount}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-black/10 p-6 shadow-xs space-y-4 text-xs">
              <div>
                <h3 className="font-display text-2xl font-black uppercase mb-2">Delivery Details</h3>
                <p className="font-bold text-sm">{selectedOrder.shippingAddress?.fullName}</p>
                <p className="text-black/70">{selectedOrder.shippingAddress?.phone}</p>
                <p className="text-black/70 mt-1">
                  {selectedOrder.shippingAddress?.street}, {selectedOrder.shippingAddress?.city},{' '}
                  {selectedOrder.shippingAddress?.state} - {selectedOrder.shippingAddress?.postalCode}
                </p>
              </div>
              <div className="border-t border-black/10 pt-4">
                <h3 className="font-display text-2xl font-black uppercase mb-2">Payment</h3>
                <p className="uppercase font-bold">
                  Method: {selectedOrder.paymentMethod === 'upi' ? 'UPI' : 'Cash on Delivery'}
                </p>
                <p className="capitalize text-black/75 mt-1">
                  Payment Status: <strong>{selectedOrder.paymentStatus.replace('_', ' ')}</strong>
                </p>
                {selectedOrder.upiTransactionRef && (
                  <p className="font-mono-tabular text-black/75 mt-1">
                    UTR Ref: {selectedOrder.upiTransactionRef}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none mb-8">
          My Orders
        </h1>

        {orders.length === 0 ? (
          <div className="rounded-3xl bg-white border border-black/10 p-12 text-center shadow-xs">
            <Package className="h-10 w-10 mx-auto text-black/30 mb-3" />
            <h2 className="font-display text-3xl font-black uppercase mb-2">No orders yet</h2>
            <p className="text-sm text-black/60 mb-6">
              Once you place an order, you can track every step right here.
            </p>
            <Link
              to="/#shop-grid"
              className="inline-flex rounded-full bg-[#141210] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <Link
                key={ord._id}
                to={`/orders/${ord._id}`}
                className="block rounded-3xl bg-white border border-black/10 p-5 sm:p-6 hover:border-[#141210] transition shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono-tabular text-sm font-black">{ord.orderNumber}</p>
                    <p className="text-xs text-black/55 mt-0.5 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(ord.createdAt).toLocaleString()} ·{' '}
                      {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus.replace('_', ' ')})
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
                        STATUS_BADGE[ord.status] || 'bg-black/10'
                      }`}
                    >
                      {ord.status}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setInvoiceOrder(ord);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FACC15] text-[#141210] hover:bg-black hover:text-white px-3 py-1 text-[10px] font-black uppercase cursor-pointer transition"
                    >
                      <FileText className="h-3 w-3" />
                      Invoice
                    </button>
                    <span className="font-mono-tabular text-base font-black">
                      {ord.currencySymbol || formatPrice(0).slice(0, 1)}
                      {ord.totalAmount}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
