import { LogIn, LogOut, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { CARD_IMAGES } from '../data/ethiopiaCatalog';
import type { WalletAccount } from '../types/wallet';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  wallet: WalletAccount;
  isCloudSynced: boolean;
  userEmail: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onResetGuest: () => void;
}

export function AccountModal({
  open,
  onClose,
  wallet,
  isCloudSynced,
  userEmail,
  onSignIn,
  onSignOut,
  onResetGuest,
}: AccountModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1B2A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EE] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-28 overflow-hidden bg-[#0D1B2A]">
          <img
            src={CARD_IMAGES.skyline}
            alt="Addis Ababa financial district"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/85 via-[#0D1B2A]/40 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-[#0D1B2A]/50 text-white hover:bg-[#0D1B2A]/75 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <p id="account-title" className="absolute bottom-3 left-6 font-display text-base font-bold text-white">
            PWallet Account
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <img
              src={CARD_IMAGES.avatar}
              alt={wallet.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#E2E7EE] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-[#0D1B2A] truncate">
                {wallet.displayName}
              </p>
              <p className="text-xs text-[#526071] font-mono tabular-nums">
                {wallet.phoneNumber} · {wallet.kycTier}
              </p>
              {userEmail && (
                <p className="text-xs text-[#526071] truncate mt-0.5">{userEmail}</p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7F9] border border-[#E2E7EE] flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0066CC] shrink-0 mt-0.5" />
            <div className="text-xs text-[#526071] leading-relaxed">
              {isCloudSynced ? (
                <span>
                  Your balance, Mastercard Ethiopia cards, and transaction history are synced privately to your Google account.
                </span>
              ) : (
                <span>
                  You are browsing in local preview mode. Sign in with Google to save your wallet, cards, and receipts across devices.
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {isCloudSynced ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full h-11 rounded-xl border border-[#E2E7EE] text-[#0D1B2A] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F5F7F9] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="w-full h-11 rounded-xl bg-[#0066CC] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0052A3] transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In with Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetGuest();
                    onClose();
                  }}
                  className="w-full h-11 rounded-xl border border-[#E2E7EE] text-[#526071] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F5F7F9] hover:text-[#0D1B2A] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Sample Wallet
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
