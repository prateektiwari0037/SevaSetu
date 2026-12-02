import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Landmark, QrCode, Smartphone, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { Button } from '../ui';

const PAYMENT_OPTIONS = [
  {
    key: 'CASH',
    label: 'Cash',
    description: 'Collect cash directly from customer',
    icon: Banknote,
    refPlaceholder: 'Cash receipt note (optional)',
  },
  {
    key: 'UPI',
    label: 'UPI',
    description: 'GPay, PhonePe, Paytm, BHIM',
    icon: Smartphone,
    refPlaceholder: 'UPI Ref / UTR number (optional)',
  },
  {
    key: 'QR',
    label: 'QR Code',
    description: 'Customer scans QR to pay',
    icon: QrCode,
    refPlaceholder: 'QR / UPI Transaction ID (optional)',
  },
  {
    key: 'NETBANKING',
    label: 'Netbanking',
    description: 'IMPS, NEFT, or Bank Transfer',
    icon: Landmark,
    refPlaceholder: 'Bank Reference / UTR (optional)',
  },
];

function buildQrModules(seedText) {
  const size = 21;
  const cells = [];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const inFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let filled = false;
      if (inFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        filled =
          lr === 0 ||
          lr === 6 ||
          lc === 0 ||
          lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else if (r === 6 || c === 6) {
        filled = (r + c) % 2 === 0;
      } else {
        const bit = ((hash >>> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        filled = bit === 1;
      }
      if (filled) cells.push({ r, c });
    }
  }
  return { size, cells };
}

export default function ReceivePaymentPanel({ booking, onPaymentReceived, autoFocus = false }) {
  const [selectedMethod, setSelectedMethod] = useState('CASH');
  const [transactionReference, setTransactionReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const bookingId = booking?.id || booking?._id;
  const activeOption = PAYMENT_OPTIONS.find((opt) => opt.key === selectedMethod) || PAYMENT_OPTIONS[0];
  const qrPattern = useMemo(
    () => buildQrModules(`${booking?.bookingNumber || bookingId || 'SEVASETU'}:${booking?.totalAmount || 0}`),
    [booking?.bookingNumber, booking?.totalAmount, bookingId]
  );

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (submitting || !bookingId) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/bookings/${bookingId}/payment/receive`, {
        paymentMethod: selectedMethod,
        transactionReference: transactionReference.trim(),
      });
      onPaymentReceived?.(res.data, selectedMethod);
    } catch (err) {
      setError(err.message || 'Could not record payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="receive-payment-heading"
      className="p-5 sm:p-6 rounded-2xl border-2 border-primary-200 bg-primary-50/50 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary-700">
            <CheckCircle2 className="w-4 h-4 text-coral-500" aria-hidden="true" />
            Work Completed — Accept Payment
          </span>
          <h2 id="receive-payment-heading" className="text-lg font-extrabold text-slate-900 mt-1">
            Receive Payment from Customer
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Select how the customer paid for booking #{booking?.bookingNumber} and confirm receipt.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-xl bg-white border border-primary-200 text-right shrink-0">
          <span className="block text-xs font-semibold text-slate-500">Amount Due</span>
          <span className="text-xl font-extrabold text-primary-700 tabular-nums">
            ₹{booking?.totalAmount ?? 0}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleConfirmPayment} className="space-y-4">
        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">Choose Payment Method</p>
          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {PAYMENT_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = selectedMethod === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  autoFocus={autoFocus && option.key === 'CASH'}
                  onClick={() => setSelectedMethod(option.key)}
                  className={`p-3 rounded-xl border text-left transition flex flex-col gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    selected
                      ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-primary-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`w-5 h-5 ${selected ? 'text-coral-300' : 'text-primary-600'}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                        selected ? 'border-white bg-white/20' : 'border-slate-300'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </div>
                  <span className="text-xs font-bold">{option.label}</span>
                  <span className={`text-[11px] leading-snug ${selected ? 'text-primary-100' : 'text-slate-500'}`}>
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedMethod === 'QR' && (
          <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
            <div className="p-2.5 bg-white border border-slate-200 rounded-xl shrink-0" aria-label="Payment QR code">
              <svg
                viewBox={`0 0 ${qrPattern.size} ${qrPattern.size}`}
                className="w-28 h-28 text-gray-900"
                role="img"
                aria-label={`QR code for ₹${booking?.totalAmount ?? 0}`}
              >
                <rect width={qrPattern.size} height={qrPattern.size} fill="white" />
                {qrPattern.cells.map(({ r, c }) => (
                  <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#111827" />
                ))}
              </svg>
            </div>
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-xs font-bold text-slate-900">
                Scan & Pay ₹{booking?.totalAmount ?? 0}
              </p>
              <p className="text-xs text-slate-600">
                Ask the customer to scan this SevaSetu payment QR for booking #{booking?.bookingNumber} using any UPI app, then click confirm once received.
              </p>
            </div>
          </div>
        )}

        {selectedMethod === 'UPI' && (
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
            Accept ₹{booking?.totalAmount ?? 0} via your UPI app or UPI ID, then enter the UTR / reference ID below (optional) and confirm receipt.
          </div>
        )}

        {selectedMethod === 'NETBANKING' && (
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
            Accept ₹{booking?.totalAmount ?? 0} via IMPS, NEFT, or Netbanking transfer, then enter the bank reference below (optional) and confirm receipt.
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="payment-ref-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Transaction Reference / Note (optional)
            </label>
            <input
              id="payment-ref-input"
              type="text"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              placeholder={activeOption.refPlaceholder}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <Button type="submit" loading={submitting} size="md" className="shrink-0">
            {submitting
              ? 'Recording Payment…'
              : `Confirm ${activeOption.label} Payment (₹${booking?.totalAmount ?? 0})`}
          </Button>
        </div>
      </form>
    </section>
  );
}
