import { CheckCircle2, Download, FileText, Printer, QrCode, ShieldCheck, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { ProductThumbnail } from './ProductThumbnail';

function buildInvoiceDownloadHtml(order, settings) {
  const sym = order.currencySymbol || settings.currencySymbol || '₹';
  const invNumber = `INV-${order.orderNumber || 'ORDER'}`;
  const issued = new Date(order.createdAt).toLocaleString();
  const itemRows = (order.items || [])
    .map(
      (i) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">
          <strong>${i.name}</strong>
          ${
            i.selectedSize || i.selectedColor
              ? `<div style="font-size:11px;color:#6b7280;">${[
                  i.selectedSize ? `Size: ${i.selectedSize}` : '',
                  i.selectedColor ? `Color: ${i.selectedColor}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}</div>`
              : ''
          }
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;">${i.quantity}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">${sym}${i.price}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;">${sym}${
          Number(i.price) * Number(i.quantity)
        }</td>
      </tr>`
    )
    .join('');

  const bundleRows = (order.bundles || [])
    .map(
      (b, idx) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">
          <strong>Custom ${b.products?.length || 3}-Pack #${idx + 1}</strong>
          <div style="font-size:11px;color:#6b7280;">${(b.products || [])
            .map((p) => p.name)
            .join(', ')}</div>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;">${b.quantity || 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">${sym}${b.bundleTotal}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;">${sym}${
          Number(b.bundleTotal) * Number(b.quantity || 1)
        }</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${invNumber} - ${settings.storeName || 'Store'}</title>
</head>
<body style="font-family:Arial,sans-serif;color:#141210;margin:0;padding:32px;background:#f9fafb;">
  <div style="max-width:780px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #141210;padding-bottom:16px;margin-bottom:20px;">
      <div>
        <h1 style="margin:0;font-size:26px;letter-spacing:1px;text-transform:uppercase;">${settings.storeName || 'KARTVAULT'}</h1>
        <p style="margin:4px 0 0;color:#6b7280;font-size:12px;">${settings.tagline || ''} · ${settings.supportEmail || ''}</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:900;">${invNumber}</div>
        <div style="font-size:12px;color:#6b7280;">Order: ${order.orderNumber}</div>
        <div style="font-size:12px;color:#6b7280;">Date: ${issued}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:24px;margin-bottom:20px;font-size:13px;">
      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;">Billed &amp; Shipped To</div>
        <p style="margin:4px 0;"><strong>${order.shippingAddress?.fullName || ''}</strong></p>
        <p style="margin:2px 0;">${order.shippingAddress?.street || ''}, ${order.shippingAddress?.city || ''}</p>
        <p style="margin:2px 0;">${order.shippingAddress?.state || ''} ${order.shippingAddress?.postalCode || ''}, ${order.shippingAddress?.country || 'India'}</p>
        <p style="margin:2px 0;">Phone: ${order.shippingAddress?.phone || ''}</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;">Payment &amp; Status</div>
        <p style="margin:4px 0;">Method: <strong>${(order.paymentMethod || '').toUpperCase()}</strong></p>
        <p style="margin:2px 0;">Payment: <strong>${(order.paymentStatus || '').toUpperCase()}</strong></p>
        <p style="margin:2px 0;">Order Status: <strong>${order.status || ''}</strong></p>
        ${order.upiTransactionRef ? `<p style="margin:2px 0;">UTR: ${order.upiTransactionRef}</p>` : ''}
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#f5f0e8;text-transform:uppercase;font-size:11px;">
          <th style="padding:10px 8px;text-align:left;">Item &amp; Variant</th>
          <th style="padding:10px 8px;text-align:center;">Qty</th>
          <th style="padding:10px 8px;text-align:right;">Unit Price</th>
          <th style="padding:10px 8px;text-align:right;">Line Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}${bundleRows}</tbody>
    </table>
    <div style="margin-top:20px;margin-left:auto;max-width:280px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Subtotal</span><span>${sym}${order.subtotal}</span></div>
      ${
        order.bundleDiscount > 0
          ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#15803D;"><span>Bundle Discount</span><span>-${sym}${order.bundleDiscount}</span></div>`
          : ''
      }
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Shipping</span><span>${
        order.shippingFee === 0 ? 'FREE' : `${sym}${order.shippingFee}`
      }</span></div>
      <div style="display:flex;justify-content:space-between;padding:10px 0 0;margin-top:6px;border-top:2px solid #141210;font-size:18px;font-weight:900;">
        <span>Total Payable</span><span>${sym}${order.totalAmount}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Print-ready Visual Retail / GST Invoice Modal.
 */
export function InvoiceModal({ order, onClose }) {
  const { settings } = useSettings();
  if (!order) return null;

  const sym = order.currencySymbol || settings.currencySymbol || '₹';
  const invoiceNumber = `INV-${order.orderNumber || order._id?.slice(-6)?.toUpperCase()}`;
  const isPaid = order.paymentStatus === 'paid';
  const isCancelled = order.status === 'Cancelled';

  function handleDownloadHtml() {
    const html = buildInvoiceDownloadHtml(order, settings);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="kv-invoice-print-sheet w-full max-w-3xl rounded-[28px] bg-white text-[#141210] shadow-2xl overflow-hidden my-auto print:shadow-none print:rounded-none print:max-w-none">
        {/* Top Action Bar (hidden when printing) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-[#141210] text-white px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
            <FileText className="h-4 w-4 text-[#FACC15]" />
            <span>Tax &amp; Retail Invoice · {invoiceNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] text-[#141210] hover:bg-white px-4 py-1.5 text-[11px] font-black uppercase cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="rounded-full bg-white/10 hover:bg-white/20 p-1.5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="p-6 sm:p-9 space-y-6 text-xs">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#141210] pb-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#141210] text-[#FACC15] px-3.5 py-1 font-display text-lg font-black uppercase tracking-wider">
                {settings.storeName || 'KARTVAULT'}
              </div>
              {settings.tagline && (
                <p className="font-bold text-black/75 mt-2">{settings.tagline}</p>
              )}
              {settings.supportEmail && (
                <p className="font-mono-tabular text-[11px] text-black/55">
                  Support: {settings.supportEmail}
                </p>
              )}
            </div>

            <div className="text-left sm:text-right space-y-1">
              <p className="font-mono-tabular text-[10px] uppercase tracking-widest text-black/50">
                OFFICIAL TAX INVOICE
              </p>
              <h2 className="font-display text-3xl font-black uppercase leading-none">
                {invoiceNumber}
              </h2>
              <p className="font-mono-tabular text-[11px] text-black/65">
                Order Ref: <strong>{order.orderNumber}</strong>
              </p>
              <p className="font-mono-tabular text-[11px] text-black/55">
                Issued: {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Billing / Shipping & Payment Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6 rounded-2xl bg-[#F5F0E8] p-4 space-y-1">
              <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-black/50 mb-1">
                Billed &amp; Shipped To
              </p>
              <p className="font-bold text-sm">{order.shippingAddress?.fullName}</p>
              <p className="text-black/75">
                {order.shippingAddress?.street}, {order.shippingAddress?.city}
              </p>
              <p className="text-black/75">
                {order.shippingAddress?.state} {order.shippingAddress?.postalCode},{' '}
                {order.shippingAddress?.country || 'India'}
              </p>
              <p className="font-mono-tabular text-[11px] text-black/75 pt-1">
                Phone: {order.shippingAddress?.phone}
              </p>
              {order.shippingAddress?.email && (
                <p className="font-mono-tabular text-[11px] text-black/60">
                  Email: {order.shippingAddress.email}
                </p>
              )}
            </div>

            <div className="sm:col-span-6 rounded-2xl bg-[#F5F0E8] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-black/50 mb-1">
                    Payment Details
                  </p>
                  <p className="font-bold">
                    Method: {(order.paymentMethod || 'cod').toUpperCase()}
                  </p>
                  {order.upiTransactionRef && (
                    <p className="font-mono-tabular text-[11px] text-black/75 mt-0.5 flex items-center gap-1">
                      <QrCode className="h-3 w-3" />
                      UTR: {order.upiTransactionRef}
                    </p>
                  )}
                  {order.paymentMethod === 'upi' && settings.upiId && (
                    <p className="font-mono-tabular text-[11px] text-black/60">
                      Merchant UPI: {settings.upiId}
                    </p>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-black uppercase ${
                    isCancelled
                      ? 'bg-red-100 text-red-700'
                      : isPaid
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {isCancelled
                    ? 'Cancelled'
                    : isPaid
                      ? 'Paid'
                      : order.paymentStatus === 'verification_pending'
                        ? 'UPI Verifying'
                        : 'Payment Pending'}
                </span>
              </div>

              <div className="pt-2 border-t border-black/10 flex items-center justify-between text-[11px]">
                <span className="text-black/60">Fulfillment Stage:</span>
                <span className="font-extrabold uppercase">{order.status}</span>
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="rounded-2xl border border-black/10 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#141210] text-white font-mono-tabular text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Item &amp; Variant</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {(order.items || []).map((item, idx) => (
                  <tr key={`${item.product}-${idx}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-lg bg-[#F5F0E8] p-1 flex items-center justify-center">
                          <ProductThumbnail
                            src={item.imageUrl}
                            hasModel={Boolean(item.model3dUrl)}
                            alt={item.name}
                            badgeClassName="text-[#141210]"
                            className="h-full object-contain"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-sm">{item.name}</p>
                          {(item.selectedSize || item.selectedColor) && (
                            <p className="text-[11px] text-black/60">
                              {[
                                item.selectedSize ? `Size: ${item.selectedSize}` : '',
                                item.selectedColor ? `Color: ${item.selectedColor}` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-mono-tabular font-bold">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular">
                      {sym}
                      {item.price}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold">
                      {sym}
                      {Number(item.price) * Number(item.quantity)}
                    </td>
                  </tr>
                ))}

                {(order.bundles || []).map((b, idx) => (
                  <tr key={`${b.bundleId}-${idx}`} className="bg-[#F5F0E8]/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-sm">
                        Custom {b.products?.length || 3}-Pack Bundle #{idx + 1}
                      </p>
                      <p className="text-[11px] text-black/60">
                        {(b.products || []).map((p) => p.name).join(', ')}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center font-mono-tabular font-bold">
                      {b.quantity || 1}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular">
                      {sym}
                      {b.bundleTotal}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold">
                      {sym}
                      {Number(b.bundleTotal) * Number(b.quantity || 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Verification Seal */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-5 pt-2">
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-black/20 px-4 py-3 text-[11px] text-black/65">
              <ShieldCheck className="h-6 w-6 text-[#15803D] shrink-0" />
              <div>
                <p className="font-bold text-black uppercase">Verified Digital Store Invoice</p>
                <p>Prices shown inclusive of applicable taxes. Thank you for shopping with us.</p>
              </div>
            </div>

            <div className="w-full sm:w-72 rounded-2xl bg-[#F5F0E8] p-4 space-y-1.5">
              <div className="flex justify-between text-black/65">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {sym}
                  {order.subtotal}
                </span>
              </div>
              {order.bundleDiscount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Bundle Discount</span>
                  <span className="font-mono-tabular">
                    -{sym}
                    {order.bundleDiscount}
                  </span>
                </div>
              )}
              {order.promoDiscount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>Promo ({order.promoCode || 'OFFER'})</span>
                  <span className="font-mono-tabular">
                    -{sym}
                    {order.promoDiscount}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-black/65">
                <span>Shipping</span>
                <span className="font-mono-tabular">
                  {order.shippingFee === 0 ? 'FREE' : `${sym}${order.shippingFee}`}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t-2 border-[#141210] text-lg font-black">
                <span>Grand Total</span>
                <span className="font-mono-tabular">
                  {sym}
                  {order.totalAmount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
