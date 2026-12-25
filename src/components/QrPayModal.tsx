import { CreditCard, QrCode, Wallet, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { FundingSource, MastercardCard, PaymentInput } from '../types/wallet';
import { formatMoney } from '../utils/walletLogic';

interface QrPayModalProps {
  open: boolean;
  onClose: () => void;
  cards: MastercardCard[];
  walletBalanceEtb: number;
  onPay: (input: PaymentInput) => Promise<void>;
}

const SAMPLE_MERCHANTS = [
  { name: 'Tomoca Coffee Bole', code: '502114', defaultAmount: 420 },
  { name: "Kaldi's Coffee Edna Mall", code: '339012', defaultAmount: 650 },
  { name: 'Shoa Supermarket Piassa', code: '771240', defaultAmount: 2150 },
];

export function QrPayModal({
  open,
  onClose,
  cards,
  walletBalanceEtb,
  onPay,
}: QrPayModalProps) {
  const [merchantName, setMerchantName] = useState(SAMPLE_MERCHANTS[0].name);
  const [merchantCode, setMerchantCode] = useState(SAMPLE_MERCHANTS[0].code);
  const [amountInput, setAmountInput] = useState(String(SAMPLE_MERCHANTS[0].defaultAmount));
  const [fundingSource, setFundingSource] = useState<FundingSource>('wallet');
  const [cardId, setCardId] = useState(cards[0]?.id ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const activeCardId = cardId || cards[0]?.id;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!merchantName.trim() || !merchantCode.trim()) {
      setError('Enter the merchant name and till/QR code.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter an amount greater than 0 ETB.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onPay({
        title: merchantName.trim(),
        counterparty: `Merchant #${merchantCode.trim()}`,
        category: 'merchant',
        amount: numeric,
        currency: 'ETB',
        fundingSource,
        cardId: activeCardId,
        note: 'QR / Till payment',
        isInternational: false,
        isOnline: false,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1B2A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-title"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EE] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mt-3" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E7EE]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EBF3FC] text-[#0066CC] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <h2 id="qr-title" className="font-display text-base font-bold text-[#0D1B2A]">
              QR &amp; Merchant Till Pay
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR payment dialog"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#F5F7F9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          <div>
            <p className="text-xs font-medium text-[#526071] mb-2">Sample Merchant QR Codes</p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_MERCHANTS.map((m) => (
                <button
                  key={m.code}
                  type="button"
                  onClick={() => {
                    setMerchantName(m.name);
                    setMerchantCode(m.code);
                    setAmountInput(String(m.defaultAmount));
                    setError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    merchantCode === m.code
                      ? 'bg-[#0D1B2A] text-white'
                      : 'bg-[#F5F7F9] text-[#0D1B2A] hover:bg-[#E8EDF3]'
                  }`}
                >
                  {m.name.split(' ')[0]} · #{m.code}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qr-merchant-name" className="block text-xs font-medium text-[#526071] mb-1.5">
                Merchant Name
              </label>
              <input
                id="qr-merchant-name"
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label htmlFor="qr-merchant-code" className="block text-xs font-medium text-[#526071] mb-1.5">
                Till / Short Code
              </label>
              <input
                id="qr-merchant-code"
                type="text"
                value={merchantCode}
                onChange={(e) => setMerchantCode(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] font-mono text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="qr-amount" className="block text-xs font-medium text-[#526071] mb-1.5">
              Amount (ETB)
            </label>
            <input
              id="qr-amount"
              type="number"
              min="1"
              step="0.01"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-[#E2E7EE] font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setFundingSource('wallet')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                fundingSource === 'wallet'
                  ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                  : 'border-[#E2E7EE] hover:bg-[#F5F7F9]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1B2A]">
                <Wallet className="w-3.5 h-3.5 text-[#0066CC]" />
                PWallet ETB
              </div>
              <p className="text-[11px] font-mono text-[#526071] mt-1 tabular-nums">
                {formatMoney(walletBalanceEtb, 'ETB')}
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setFundingSource('mastercard');
                if (!cardId && cards[0]) setCardId(cards[0].id);
              }}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                fundingSource === 'mastercard'
                  ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                  : 'border-[#E2E7EE] hover:bg-[#F5F7F9]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1B2A]">
                <CreditCard className="w-3.5 h-3.5 text-[#0066CC]" />
                Mastercard
              </div>
              <p className="text-[11px] font-mono text-[#526071] mt-1 tabular-nums">
                •••• {cards.find((c) => c.id === activeCardId)?.last4 ?? '4829'}
              </p>
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C] bg-[#FDECEC] px-3.5 py-2.5 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#0066CC] text-white text-sm font-semibold hover:bg-[#0052A3] disabled:opacity-60 transition-colors cursor-pointer tabular-nums"
          >
            {submitting
              ? 'Paying...'
              : `Pay ${formatMoney(Number(amountInput) || 0, 'ETB')}`}
          </button>
        </div>
      </form>
    </div>
  );
}
