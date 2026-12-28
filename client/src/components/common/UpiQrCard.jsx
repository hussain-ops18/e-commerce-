import { Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { resolveMediaUrl } from '../../services/api';

/**
 * Builds a standard UPI deep link from Admin's upiPayUrl or upiId,
 * optionally embedding exact order amount when provided at checkout.
 */
function buildUpiUri({ upiId, upiPayUrl, merchantName, storeName, currencyCode, amount }) {
  const cleanId = String(upiId || '').trim();
  const cleanUrl = String(upiPayUrl || '').trim();
  const pn = encodeURIComponent((merchantName || storeName || 'Store').trim());
  const cu = encodeURIComponent((currencyCode || 'INR').trim());

  let base = '';
  if (cleanUrl) {
    base = cleanUrl;
  } else if (cleanId) {
    base = `upi://pay?pa=${encodeURIComponent(cleanId)}&pn=${pn}&cu=${cu}`;
  }

  if (!base) return '';

  if (amount !== undefined && amount !== null && Number(amount) > 0) {
    const amt = Number(amount).toFixed(2);
    const hasQuery = base.includes('?');
    if (!/[?&]am=/i.test(base)) {
      base += `${hasQuery ? '&' : '?'}am=${amt}`;
    }
    if (!/[?&]tn=/i.test(base)) {
      base += `&tn=${encodeURIComponent(`${storeName || 'Store'} Order`)}`;
    }
  }

  return base;
}

export function UpiQrCard({
  upiId = '',
  upiPayUrl = '',
  upiQrCodeUrl = '',
  upiQrMode = 'auto',
  merchantName = '',
  storeName = 'KARTVAULT',
  currencyCode = 'INR',
  currencySymbol = '₹',
  amount,
  allowDownload = false,
}) {
  const [generatedQr, setGeneratedQr] = useState('');
  const [copied, setCopied] = useState(false);

  const effectiveUpiLink = useMemo(
    () =>
      buildUpiUri({
        upiId,
        upiPayUrl,
        merchantName,
        storeName,
        currencyCode,
        amount,
      }),
    [upiId, upiPayUrl, merchantName, storeName, currencyCode, amount]
  );

  const useUploaded = upiQrMode === 'upload' && Boolean(upiQrCodeUrl?.trim());

  useEffect(() => {
    let active = true;
    async function makeQr() {
      if (useUploaded || !effectiveUpiLink) {
        setGeneratedQr('');
        return;
      }
      try {
        const dataUrl = await QRCode.toDataURL(effectiveUpiLink, {
          width: 340,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#141210',
            light: '#F5F0E8',
          },
        });
        if (active) setGeneratedQr(dataUrl);
      } catch {
        if (active) setGeneratedQr('');
      }
    }
    makeQr();
    return () => {
      active = false;
    };
  }, [effectiveUpiLink, useUploaded]);

  function handleCopy() {
    if (!upiId) return;
    navigator.clipboard.writeText(upiId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  const qrSrc = useUploaded ? resolveMediaUrl(upiQrCodeUrl) : generatedQr;

  return (
    <div className="rounded-3xl bg-[#141210] text-white p-4 sm:p-5 border border-white/10 shadow-lg">
      {/* Header Badge */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] text-[#141210] px-3 py-1 font-display text-xs font-black uppercase tracking-wider">
          <QrCode className="h-3.5 w-3.5" />
          {merchantName || storeName} UPI
        </span>
        {amount !== undefined && Number(amount) > 0 && (
          <span className="font-mono-tabular text-xs font-black text-[#FACC15]">
            {currencySymbol}
            {Number(amount).toLocaleString('en-IN')}
          </span>
        )}
      </div>

      {/* QR Surface */}
      <div className="flex flex-col sm:flex-row gap-4 items-center">
        <div className="h-40 w-40 shrink-0 rounded-2xl bg-[#F5F0E8] p-2.5 flex items-center justify-center shadow-inner">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="UPI Payment QR Code"
              className="h-full w-full object-contain rounded-lg"
            />
          ) : (
            <div className="text-center text-[11px] text-[#141210]/55 px-2">
              <QrCode className="h-7 w-7 mx-auto mb-1 opacity-50" />
              Enter UPI ID or URL to auto-generate QR
            </div>
          )}
        </div>

        <div className="flex-1 w-full space-y-2.5 text-xs">
          <p className="text-[11px] uppercase tracking-wider text-white/60 font-bold">
            {useUploaded ? 'Custom Store QR Image' : 'Auto-Generated Scannable UPI QR'}
          </p>

          {upiId && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 border border-white/10 px-3 py-2">
              <span className="font-mono-tabular font-bold truncate text-white">{upiId}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] px-2.5 py-1 text-[10px] font-extrabold uppercase cursor-pointer transition"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {effectiveUpiLink && (
              <a
                href={effectiveUpiLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] hover:bg-[#16A34A] text-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition"
              >
                Pay via UPI App
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            {allowDownload && generatedQr && !useUploaded && (
              <a
                href={generatedQr}
                download={`${(storeName || 'store').toLowerCase()}-upi-qr.png`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition"
              >
                <Download className="h-3 w-3" />
                Save QR
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
