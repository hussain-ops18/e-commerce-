import { Search, Truck } from 'lucide-react';
import { useState } from 'react';
import { ordersApi } from '../services/api';
import { TrackingTimeline } from './OrdersPage';

export function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleTrack(e) {
    e.preventDefault();
    setError('');
    setTracking(null);
    setLoading(true);
    try {
      const data = await ordersApi.trackPublic(orderNumber.trim(), contact.trim());
      setTracking(data.tracking);
    } catch (err) {
      setError(err.message || 'No matching order found.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-8">
          <p className="font-mono-tabular text-xs uppercase tracking-[0.2em] text-black/55 mb-2">
            REAL-TIME ORDER LOOKUP
          </p>
          <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none">
            Track Your Order
          </h1>
        </div>

        <form
          onSubmit={handleTrack}
          className="rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs space-y-4 mb-8"
        >
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
              Order Number
            </label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. ORD-20261225-A1B2"
              className="w-full rounded-2xl border border-black/15 px-4 py-3 text-sm font-mono-tabular uppercase focus:border-[#141210] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
              Phone Number or Email used at Checkout
            </label>
            <input
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone or email"
              className="w-full rounded-2xl border border-black/15 px-4 py-3 text-sm focus:border-[#141210] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#141210] text-white py-3.5 text-xs font-black uppercase tracking-wider hover:bg-[#B91C1C] transition cursor-pointer"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {tracking && (
          <div className="rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/10">
              <div>
                <p className="font-mono-tabular text-sm font-black">{tracking.orderNumber}</p>
                <p className="text-xs text-black/60">
                  {tracking.itemCount} item(s) · {tracking.currencySymbol}
                  {tracking.totalAmount} ({tracking.paymentMethod.toUpperCase()})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141210] text-white px-4 py-1.5 text-xs font-bold uppercase">
                <Truck className="h-3.5 w-3.5 text-[#FACC15]" />
                {tracking.status}
              </span>
            </div>

            <TrackingTimeline status={tracking.status} trackingHistory={tracking.trackingHistory} />
          </div>
        )}
      </div>
    </div>
  );
}
