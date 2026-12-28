import { CheckCircle2, Loader2, QrCode, ShieldCheck, Tag, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UpiQrCard } from '../components/common/UpiQrCard';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { ordersApi, promotionsApi } from '../services/api';
import { getCartLineKey } from '../utils/variants';

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, bundles, totals, clearAll } = useCart();
  const { settings, formatPrice } = useSettings();
  const navigate = useNavigate();

  const defaultMethod = settings.enableCOD ? 'cod' : 'upi';
  const [paymentMethod, setPaymentMethod] = useState(defaultMethod);
  const [upiTransactionRef, setUpiTransactionRef] = useState('');
  const [paymentSession, setPaymentSession] = useState(null);
  const [startingSession, setStartingSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [error, setError] = useState('');

  const [shipping, setShipping] = useState({
    fullName: user?.name || '',
    phone: '',
    email: user?.email || '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  // Automatically poll active UPI payment session for completion
  useEffect(() => {
    if (!paymentSession || paymentSession.status !== 'awaiting_payment') return;

    const timer = setInterval(async () => {
      try {
        const data = await ordersApi.getPaymentSession(paymentSession.sessionId);
        if (data.session) {
          setPaymentSession(data.session);
          if (data.session.status === 'paid' && data.session.completedOrderId) {
            clearInterval(timer);
            await clearAll();
            navigate(`/orders/${data.session.completedOrderId}`, { replace: true });
          }
        }
      } catch {
        // Retry on next tick
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [paymentSession, clearAll, navigate]);

  if (items.length === 0 && bundles.length === 0) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] pt-32 px-6 text-center">
        <h1 className="font-display text-5xl font-black uppercase mb-3">Nothing to Checkout</h1>
        <Link
          to="/#shop-grid"
          className="inline-flex rounded-full bg-[#141210] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
        >
          Return to Store
        </Link>
      </div>
    );
  }

  function buildOrderPayload() {
    return {
      items: items.map((i) => ({
        product: i.product?._id || i.product,
        selectedSize: i.selectedSize || '',
        selectedColor: i.selectedColor || '',
        quantity: i.quantity,
      })),
      bundles: bundles.map((b) => ({
        bundleId: b.bundleId,
        products: b.products.map((p) => p?._id || p),
        quantity: b.quantity || 1,
      })),
      promoCode: appliedPromo?.code || '',
      shippingAddress: shipping,
    };
  }

  async function handleApplyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoError('');
    setApplyingPromo(true);
    try {
      const res = await promotionsApi.validate(code, totals.discountedSubtotal);
      setAppliedPromo(res);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err.message || 'Invalid promo code.');
    } finally {
      setApplyingPromo(false);
    }
  }

  async function handleStartAutoPaymentSession() {
    setError('');
    setStartingSession(true);
    try {
      const data = await ordersApi.createPaymentSession(buildOrderPayload());
      setPaymentSession(data.session);
    } catch (err) {
      setError(err.message || 'Fill shipping details first to generate live payment QR.');
    } finally {
      setStartingSession(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await ordersApi.create({
        ...buildOrderPayload(),
        paymentMethod,
        upiTransactionRef: paymentMethod === 'upi' ? upiTransactionRef.trim() : '',
      });
      await clearAll();
      navigate(`/orders/${data.order._id}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none mb-8">
          Checkout
        </h1>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Shipping + Payment */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs space-y-4">
              <h2 className="font-display text-3xl font-black uppercase flex items-center gap-2">
                <Truck className="h-5 w-5" />
                Shipping Address
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                    Phone Number
                  </label>
                  <input
                    required
                    value={shipping.phone}
                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                    placeholder="+91 9876543210"
                    className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                  Email (for Order Tracking)
                </label>
                <input
                  type="email"
                  required
                  value={shipping.email}
                  onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                  className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                  Street / Apartment / Landmark
                </label>
                <input
                  required
                  value={shipping.street}
                  onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                  className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                    City
                  </label>
                  <input
                    required
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                    State
                  </label>
                  <input
                    required
                    value={shipping.state}
                    onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-black/60 mb-1">
                    Postal Code
                  </label>
                  <input
                    required
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                    className="w-full rounded-2xl border border-black/15 px-4 py-2.5 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs space-y-4">
              <h2 className="font-display text-3xl font-black uppercase flex items-center gap-2">
                <ShieldCheck className="h-5 w-5" />
                Payment Method
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {settings.enableCOD && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-[#141210] bg-[#141210] text-white'
                        : 'border-black/15 hover:border-black/40'
                    }`}
                  >
                    <p className="font-bold text-sm uppercase">Cash on Delivery</p>
                    <p
                      className={`text-xs mt-1 ${
                        paymentMethod === 'cod' ? 'text-white/75' : 'text-black/60'
                      }`}
                    >
                      Pay in cash or UPI when your order arrives.
                    </p>
                  </button>
                )}

                {settings.enableUPI && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                      paymentMethod === 'upi'
                        ? 'border-[#141210] bg-[#141210] text-white'
                        : 'border-black/15 hover:border-black/40'
                    }`}
                  >
                    <p className="font-bold text-sm uppercase flex items-center gap-1.5">
                      <QrCode className="h-4 w-4 text-[#FACC15]" />
                      UPI Pay / QR Code
                    </p>
                    <p
                      className={`text-xs mt-1 ${
                        paymentMethod === 'upi' ? 'text-white/75' : 'text-black/60'
                      }`}
                    >
                      Scan auto-fetched store QR or pay via live payment session.
                    </p>
                  </button>
                )}
              </div>

              {paymentMethod === 'upi' && (
                <div className="space-y-4">
                  <UpiQrCard
                    upiId={paymentSession?.upiId || settings.upiId}
                    upiPayUrl={paymentSession?.upiUri || settings.upiPayUrl}
                    upiQrCodeUrl={settings.upiQrCodeUrl}
                    upiQrMode={settings.upiQrMode}
                    merchantName={settings.upiMerchantName}
                    storeName={settings.storeName}
                    currencyCode={settings.currencyCode}
                    currencySymbol={settings.currencySymbol}
                    amount={paymentSession?.amount || totals.totalAmount}
                  />

                  {/* Live Auto-Payment Session Status / Trigger */}
                  <div className="rounded-2xl bg-[#F5F0E8] border border-black/10 p-4 flex flex-wrap items-center justify-between gap-3">
                    {paymentSession ? (
                      <div className="flex items-center gap-2.5 text-xs">
                        {paymentSession.status === 'paid' ? (
                          <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                        ) : (
                          <Loader2 className="h-4 w-4 animate-spin text-[#B91C1C]" />
                        )}
                        <div>
                          <p className="font-bold uppercase">
                            Session {paymentSession.sessionId} ·{' '}
                            {paymentSession.status.replace('_', ' ')}
                          </p>
                          <p className="text-black/60">
                            {paymentSession.status === 'awaiting_payment'
                              ? 'Listening automatically for payment confirmation...'
                              : paymentSession.status === 'paid'
                                ? 'Payment confirmed! Redirecting to order tracking...'
                                : 'Session expired. Generate a new QR session.'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-black/70">
                        <p className="font-bold uppercase">Auto Payment Completion</p>
                        <p className="text-black/55">
                          Start a live payment session so checkout auto-completes once verified.
                        </p>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={startingSession}
                      onClick={handleStartAutoPaymentSession}
                      className="rounded-full bg-[#141210] text-white hover:bg-[#15803D] px-4 py-2 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer"
                    >
                      {startingSession
                        ? 'Fetching QR...'
                        : paymentSession
                          ? 'Refresh Live QR'
                          : 'Start Auto-Pay QR'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-black/65 mb-1">
                      Or Enter UPI Transaction / UTR Reference ID directly
                    </label>
                    <input
                      value={upiTransactionRef}
                      onChange={(e) => setUpiTransactionRef(e.target.value)}
                      placeholder="e.g. 435812904412"
                      className="w-full rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-sm font-mono-tabular focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Order Summary */}
          <aside className="lg:col-span-5 rounded-3xl bg-white border border-black/10 p-6 sm:p-8 shadow-xs space-y-5">
            <h2 className="font-display text-3xl font-black uppercase">Order Summary</h2>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {items.map((entry) => (
                <div key={getCartLineKey(entry)} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-tabular font-bold bg-black/5 px-2 py-0.5 rounded-full">
                      {entry.quantity}×
                    </span>
                    <span className="font-semibold truncate">
                      {entry.product.name}
                      {(entry.selectedSize || entry.selectedColor) && (
                        <span className="text-black/55 font-normal">
                          {' '}
                          ({[entry.selectedSize, entry.selectedColor].filter(Boolean).join(' · ')})
                        </span>
                      )}
                    </span>
                  </div>
                  <span className="font-mono-tabular font-bold shrink-0">
                    {formatPrice(entry.product.price * entry.quantity)}
                  </span>
                </div>
              ))}

              {bundles.map((b, idx) => {
                const raw = (b.products || []).reduce((acc, p) => acc + Number(p?.price || 0), 0);
                const disc = settings.bundleEnabled
                  ? Math.min(Number(settings.bundleDiscountAmount || 0), raw)
                  : 0;
                return (
                  <div key={b.bundleId} className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      Custom {b.products?.length}-Pack #{idx + 1}
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {formatPrice(Math.max(0, raw - disc))}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Promo Code Apply Box */}
            <div className="rounded-2xl bg-[#F5F0E8] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold uppercase tracking-wider text-black/65 inline-flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-[#B91C1C]" />
                  Promo / Offer Code
                </span>
                {appliedPromo && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedPromo(null);
                      setPromoInput('');
                      setPromoError('');
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-red-700 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. DROP20)"
                  className="flex-1 rounded-xl border border-black/15 bg-white px-3 py-2 font-mono-tabular uppercase font-bold focus:outline-none"
                />
                <button
                  type="button"
                  disabled={applyingPromo || !promoInput.trim()}
                  onClick={handleApplyPromo}
                  className="rounded-xl bg-[#141210] text-white hover:bg-[#B91C1C] px-4 py-2 font-bold uppercase cursor-pointer disabled:opacity-45"
                >
                  {applyingPromo ? '...' : 'Apply'}
                </button>
              </div>
              {appliedPromo && (
                <p className="font-bold text-[#15803D]">
                  Applied {appliedPromo.code}: -{formatPrice(appliedPromo.discountAmount)} off!
                </p>
              )}
              {promoError && <p className="font-semibold text-red-700">{promoError}</p>}
            </div>

            <div className="border-t border-black/10 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-black/65">
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatPrice(totals.subtotal)}</span>
              </div>
              {totals.bundleDiscount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Bundle Discount</span>
                  <span className="font-mono-tabular">-{formatPrice(totals.bundleDiscount)}</span>
                </div>
              )}
              {appliedPromo?.discountAmount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Promo ({appliedPromo.code})</span>
                  <span className="font-mono-tabular">
                    -{formatPrice(appliedPromo.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-black/65">
                <span>Shipping</span>
                <span className="font-mono-tabular">
                  {Math.max(0, totals.discountedSubtotal - (appliedPromo?.discountAmount || 0)) >=
                    Number(settings.freeShippingThreshold || 0) || totals.shippingFee === 0
                    ? 'FREE'
                    : formatPrice(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-black/10 text-lg font-black">
                <span>Total Payable</span>
                <span className="font-mono-tabular">
                  {formatPrice(
                    Math.max(
                      0,
                      totals.discountedSubtotal -
                        (appliedPromo?.discountAmount || 0) +
                        (Math.max(
                          0,
                          totals.discountedSubtotal - (appliedPromo?.discountAmount || 0)
                        ) >= Number(settings.freeShippingThreshold || 0)
                          ? 0
                          : Number(settings.shippingFee || 0))
                    )
                  )}
                </span>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#141210] text-white py-4 text-xs font-black uppercase tracking-wider hover:bg-[#B91C1C] transition disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Placing Order...'
                : `Place Order · ${formatPrice(
                    Math.max(
                      0,
                      totals.discountedSubtotal -
                        (appliedPromo?.discountAmount || 0) +
                        (Math.max(
                          0,
                          totals.discountedSubtotal - (appliedPromo?.discountAmount || 0)
                        ) >= Number(settings.freeShippingThreshold || 0)
                          ? 0
                          : Number(settings.shippingFee || 0))
                    )
                  )}`}
            </button>
          </aside>
        </form>
      </div>
    </div>
  );
}
