import { ArrowDownLeft, Check, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SEED_PRESET_AMOUNTS_ETB, TOPUP_CHANNELS } from '../data/ethiopiaCatalog';
import { formatMoney } from '../utils/walletLogic';

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (amountEtb: number, channelName: string) => Promise<void>;
}

export function TopUpModal({ open, onClose, onSubmit }: TopUpModalProps) {
  const [channelId, setChannelId] = useState<string>(TOPUP_CHANNELS[0].id);
  const [amountInput, setAmountInput] = useState<string>('2500');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const selectedChannel =
    TOPUP_CHANNELS.find((ch) => ch.id === channelId) ?? TOPUP_CHANNELS[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!Number.isFinite(numeric) || numeric < 50) {
      setError('Enter an amount of at least 50 ETB.');
      return;
    }
    if (numeric > 500000) {
      setError('Single instant top-up limit is 500,000 ETB.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(numeric, selectedChannel.name);
      setAmountInput('2500');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add funds.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1B2A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="topup-title"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EE] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mt-3" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E7EE]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EBF7F2] text-[#0D8A5A] flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
            <h2 id="topup-title" className="font-display text-base font-bold text-[#0D1B2A]">
              Add Funds to PWallet
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add funds dialog"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#F5F7F9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label
              htmlFor="topup-amount"
              className="block text-xs font-medium text-[#526071] mb-2"
            >
              Amount (ETB)
            </label>
            <input
              id="topup-amount"
              type="number"
              min="50"
              step="0.01"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setError('');
              }}
              placeholder="0.00"
              className="w-full h-12 px-4 rounded-xl border border-[#E2E7EE] font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
            />
            <div className="flex flex-wrap gap-2 mt-2.5">
              {SEED_PRESET_AMOUNTS_ETB.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmountInput(String(preset));
                    setError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    Number(amountInput) === preset
                      ? 'bg-[#0D1B2A] text-white'
                      : 'bg-[#F5F7F9] text-[#0D1B2A] hover:bg-[#E8EDF3]'
                  }`}
                >
                  {preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-[#526071] mb-2">
              Funding Source
            </legend>
            <div className="space-y-2">
              {TOPUP_CHANNELS.map((channel) => {
                const active = channel.id === channelId;
                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => setChannelId(channel.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                        : 'border-[#E2E7EE] bg-white hover:bg-[#F5F7F9]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0D1B2A]">{channel.name}</p>
                      <p className="text-xs text-[#526071]">{channel.detail}</p>
                    </div>
                    {active && (
                      <div className="w-5 h-5 rounded-full bg-[#0066CC] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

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
              ? 'Processing...'
              : `Add ${formatMoney(Number(amountInput) || 0, 'ETB')}`}
          </button>
        </div>
      </form>
    </div>
  );
}
