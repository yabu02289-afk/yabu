import { Check, CheckCircle2, Copy, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { WalletTransaction } from '../types/wallet';
import { formatFullTimestamp, formatMoney } from '../utils/walletLogic';

interface ReceiptDrawerProps {
  transaction: WalletTransaction | null;
  onClose: () => void;
}

export function ReceiptDrawer({ transaction, onClose }: ReceiptDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!transaction) return null;

  const isIncome = transaction.direction === 'in';

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(transaction.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1B2A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EE] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mt-3" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E7EE]">
          <h2 id="receipt-title" className="font-display text-base font-bold text-[#0D1B2A]">
            Payment Receipt
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#F5F7F9] hover:text-[#0D1B2A] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#EBF7F2] text-[#0D8A5A] flex items-center justify-center mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-xs font-medium text-[#0D8A5A] mb-1">
              {transaction.status === 'completed'
                ? 'Payment Completed'
                : transaction.status === 'pending'
                ? 'Pending Confirmation'
                : 'Failed'}
            </p>
            <p className="font-display text-3xl font-bold text-[#0D1B2A] tabular-nums tracking-tight">
              {isIncome ? '+' : '-'}
              {formatMoney(transaction.totalEtb, 'ETB')}
            </p>
            <p className="text-sm text-[#526071] mt-1">{transaction.title}</p>
          </div>

          <div className="border-t border-b border-[#E2E7EE] divide-y divide-[#EFF2F6] text-sm">
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Reference</span>
              <button
                type="button"
                onClick={() => void handleCopyRef()}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#0D1B2A] hover:text-[#0066CC] cursor-pointer"
                aria-label="Copy transaction reference"
              >
                {transaction.reference}
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#0D8A5A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Recipient / Merchant</span>
              <span className="font-medium text-[#0D1B2A] text-right truncate max-w-[60%]">
                {transaction.counterparty}
              </span>
            </div>
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Funding Source</span>
              <span className="font-medium text-[#0D1B2A]">
                {transaction.fundingSource === 'mastercard'
                  ? 'Mastercard Ethiopia'
                  : 'PWallet Balance (ETB)'}
              </span>
            </div>
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Original Amount</span>
              <span className="font-mono text-xs font-medium text-[#0D1B2A] tabular-nums">
                {formatMoney(transaction.originalAmount, transaction.originalCurrency)}
              </span>
            </div>
            {transaction.originalCurrency === 'USD' && (
              <div className="flex items-center justify-between py-3 gap-4">
                <span className="text-[#526071]">Exchange Rate</span>
                <span className="font-mono text-xs font-medium text-[#0D1B2A] tabular-nums">
                  1 USD = {transaction.exchangeRate.toFixed(2)} ETB
                </span>
              </div>
            )}
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Service / FX Fee</span>
              <span className="font-mono text-xs font-medium text-[#0D1B2A] tabular-nums">
                {transaction.feeEtb === 0 ? 'Free' : formatMoney(transaction.feeEtb, 'ETB')}
              </span>
            </div>
            <div className="flex items-center justify-between py-3 gap-4">
              <span className="text-[#526071]">Date &amp; Time</span>
              <span className="text-[#0D1B2A] text-right">
                {formatFullTimestamp(transaction.createdAt)}
              </span>
            </div>
            {transaction.note && (
              <div className="flex items-start justify-between py-3 gap-4">
                <span className="text-[#526071] shrink-0">Note</span>
                <span className="text-[#0D1B2A] text-right">{transaction.note}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 rounded-xl border border-[#E2E7EE] bg-white text-[#0D1B2A] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F5F7F9] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl bg-[#0066CC] text-white text-sm font-medium inline-flex items-center justify-center hover:bg-[#0052A3] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
