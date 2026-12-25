import { Check, Copy, Lock, Wifi } from 'lucide-react';
import { useState } from 'react';
import { CARD_IMAGES } from '../data/ethiopiaCatalog';
import type { MastercardCard } from '../types/wallet';
import { deriveDisplayCardDetails } from '../utils/walletLogic';

interface MastercardVisualProps {
  card: MastercardCard;
  revealed?: boolean;
  flipped?: boolean;
  onToggleFlip?: () => void;
  compact?: boolean;
}

export function MastercardLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-5 w-8' : 'h-7 w-11';
  return (
    <svg
      viewBox="0 0 48 30"
      className={dim}
      role="img"
      aria-label="Mastercard"
      fill="none"
    >
      <circle cx="18" cy="15" r="12" fill="#EB001B" />
      <circle cx="30" cy="15" r="12" fill="#F79E1B" fillOpacity="0.92" />
      <path
        d="M24 5.58a12 12 0 0 1 0 18.84 12 12 0 0 1 0-18.84Z"
        fill="#FF5F00"
      />
    </svg>
  );
}

export function MastercardVisual({
  card,
  revealed = false,
  flipped = false,
  onToggleFlip,
  compact = false,
}: MastercardVisualProps) {
  const [copiedField, setCopiedField] = useState<'pan' | 'cvv' | null>(null);
  const { fullPan, cvv } = deriveDisplayCardDetails(card);
  const isFrozen = card.status === 'frozen';
  const bgSrc =
    card.variant === 'virtual-global' ? CARD_IMAGES.platinum : CARD_IMAGES.obsidian;

  const copyValue = async (text: string, field: 'pan' | 'cvv') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div className="card-perspective w-full">
      <div
        className={`card-inner aspect-[1.586/1] w-full rounded-2xl ${flipped ? 'is-flipped' : ''}`}
      >
        {/* Front Face */}
        <div
          className={`card-face rounded-2xl overflow-hidden shadow-[0_14px_34px_-14px_rgba(13,27,42,0.45)] border border-white/15 select-none ${
            card.variant === 'virtual-global' ? 'bg-[#0F2744]' : 'bg-[#0D1520]'
          }`}
        >
          <img
            src={bgSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover ${
              card.variant === 'physical-ethiopia' ? 'scale-150 object-center' : ''
            }`}
          />
          <div
            className={`absolute inset-0 ${
              card.variant === 'virtual-global'
                ? 'bg-gradient-to-br from-[#0B2340]/75 via-[#0E2F56]/55 to-[#08172B]/85'
                : 'bg-gradient-to-br from-[#0D1824]/70 via-[#0F1B2B]/65 to-[#060C14]/90'
            }`}
          />

          <div
            className={`relative z-10 h-full flex flex-col justify-between text-white ${
              compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
            }`}
          >
            {/* Top row */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display font-bold tracking-tight text-white text-sm sm:text-base leading-none">
                  PWallet
                </p>
                <p className="text-[11px] text-white/75 tracking-wide mt-1">
                  Mastercard Ethiopia · {card.label}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Wifi className="w-4 h-4 text-white/70 rotate-90" aria-hidden="true" />
                <MastercardLogo size={compact ? 'sm' : 'md'} />
              </div>
            </div>

            {/* EMV Chip + Card Number */}
            <div className={compact ? 'my-1' : 'my-2'}>
              <div className="w-9 h-7 rounded-md bg-gradient-to-br from-[#E7D39C] via-[#C7A85C] to-[#9E7E36] border border-white/30 mb-3 opacity-95 flex items-center justify-center">
                <div className="w-5 h-3.5 border border-[#5B4516]/45 rounded-[2px]" />
              </div>
              <div className="flex items-center gap-2">
                <p
                  className={`font-mono font-medium tracking-[0.14em] tabular-nums text-white ${
                    compact ? 'text-[15px] sm:text-lg' : 'text-lg sm:text-[21px]'
                  }`}
                >
                  {revealed ? fullPan : card.maskedPan}
                </p>
                {revealed && (
                  <button
                    type="button"
                    onClick={() => void copyValue(fullPan.replace(/\s/g, ''), 'pan')}
                    aria-label="Copy card number"
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors text-white cursor-pointer"
                  >
                    {copiedField === 'pan' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Bottom row */}
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] text-white/60 tracking-wide">Cardholder</p>
                <p className="text-xs sm:text-sm font-medium tracking-wider text-white truncate">
                  {card.holderName}
                </p>
              </div>
              <div className="flex items-end gap-5 shrink-0">
                <div>
                  <p className="text-[10px] text-white/60 tracking-wide">Expires</p>
                  <p className="font-mono text-xs sm:text-sm tabular-nums text-white">
                    {card.expiry}
                  </p>
                </div>
                {revealed && (
                  <div>
                    <p className="text-[10px] text-white/60 tracking-wide">CVV</p>
                    <p className="font-mono text-xs sm:text-sm tabular-nums text-white">{cvv}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {isFrozen && (
            <div className="absolute inset-0 z-20 bg-[#0D1B2A]/60 backdrop-blur-[2px] flex items-center justify-center">
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 text-[#0D1B2A] text-sm font-semibold shadow-sm">
                <Lock className="w-4 h-4 text-[#B45309]" />
                Card Frozen
              </div>
            </div>
          )}
        </div>

        {/* Back Face */}
        <div className="card-face card-face-back rounded-2xl overflow-hidden bg-[#0D1B2A] border border-white/15 text-white shadow-[0_14px_34px_-14px_rgba(13,27,42,0.45)] flex flex-col">
          <div className="mt-5 h-10 w-full bg-[#060C14]" />
          <div className="px-5 py-4 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-[11px] text-white/60 mb-1.5">Authorized Signature · Security Code</p>
              <div className="flex items-center gap-2 bg-white/95 text-[#0D1B2A] rounded-lg px-3 py-2">
                <span className="flex-1 text-xs font-mono tracking-widest text-[#526071] truncate">
                  {card.holderName}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#0D1B2A]">
                  {revealed ? cvv : '•••'}
                </span>
                {revealed && (
                  <button
                    type="button"
                    onClick={() => void copyValue(cvv, 'cvv')}
                    aria-label="Copy CVV code"
                    className="p-1 rounded hover:bg-[#E2E7EE] text-[#0D1B2A] cursor-pointer"
                  >
                    {copiedField === 'cvv' ? (
                      <Check className="w-3.5 h-3.5 text-[#0D8A5A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-end justify-between gap-4 text-[11px] text-white/65 leading-relaxed">
              <p className="max-w-[75%]">
                Issued for PWallet Ethiopia members. Accepted at global online merchants, subscriptions, airlines, and contactless terminals worldwide.
              </p>
              {onToggleFlip && (
                <button
                  type="button"
                  onClick={onToggleFlip}
                  className="text-white underline underline-offset-4 text-xs font-medium shrink-0 cursor-pointer"
                >
                  Front
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
