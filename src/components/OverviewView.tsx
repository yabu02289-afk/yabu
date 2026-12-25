import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  QrCode,
  Send,
  Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { ETB_PER_USD, PAY_CATALOG } from '../data/ethiopiaCatalog';
import type {
  MastercardCard,
  NavTab,
  SavedContact,
  WalletAccount,
  WalletTransaction,
} from '../types/wallet';
import {
  computeSpendingBreakdown,
  convertCurrency,
  formatMoney,
  formatRelativeDate,
} from '../utils/walletLogic';
import { MastercardVisual } from './MastercardVisual';

interface OverviewViewProps {
  wallet: WalletAccount;
  cards: MastercardCard[];
  transactions: WalletTransaction[];
  contacts: SavedContact[];
  onNavigate: (tab: NavTab) => void;
  onOpenTopUp: () => void;
  onOpenQr: () => void;
  onSelectPayItem: (itemId: string) => void;
  onSelectContact: (contact: SavedContact) => void;
  onSelectTransaction: (tx: WalletTransaction) => void;
  onToggleCardFreeze: (cardId: string) => Promise<void>;
}

const FEATURED_PAY_IDS = [
  'eeu-electric',
  'aawsa-water',
  'ethio-telecom',
  'dstv-ethiopia',
  'ethiopian-airlines',
  'netflix',
  'aws-cloud',
  'aliexpress',
];

export function OverviewView({
  wallet,
  cards,
  transactions,
  contacts,
  onNavigate,
  onOpenTopUp,
  onOpenQr,
  onSelectPayItem,
  onSelectContact,
  onSelectTransaction,
  onToggleCardFreeze,
}: OverviewViewProps) {
  const [hideBalances, setHideBalances] = useState(false);
  const primaryCard = cards[0];
  const usdEquivalent = convertCurrency(wallet.balanceEtb, 'ETB', 'USD', ETB_PER_USD);
  const breakdown = computeSpendingBreakdown(transactions);
  const featuredItems = FEATURED_PAY_IDS.map((id) =>
    PAY_CATALOG.find((item) => item.id === id)
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const recentTx = transactions.slice(0, 6);
  const totalCardBalance = cards.reduce((sum, c) => sum + c.balanceEtb, 0);

  const maskValue = (val: string) => (hideBalances ? '••••••' : val);

  const totalWealthEtb = wallet.balanceEtb + totalCardBalance;

  return (
    <div className="space-y-5 sm:space-y-6 lg:space-y-8">
      {/* Top 2-Column Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Hero Wallet Balance */}
        <section
          aria-label="PWallet balance"
          className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-5 sm:p-7 lg:p-8 flex flex-col justify-between gap-5 lg:gap-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#526071] mb-2">
                <span>Main Balance</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{wallet.phoneNumber}</span>
              </div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-display text-3xl sm:text-[42px] font-bold tracking-tight text-[#0D1B2A] tabular-nums leading-none">
                  {maskValue(formatMoney(wallet.balanceEtb, 'ETB'))}
                </h2>
                <button
                  type="button"
                  onClick={() => setHideBalances((v) => !v)}
                  aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#F5F7F9] hover:text-[#0D1B2A] transition-colors cursor-pointer"
                >
                  {hideBalances ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-[#526071] mt-2 tabular-nums">
                Approx. {maskValue(formatMoney(usdEquivalent, 'USD'))} at 1 USD ={' '}
                {ETB_PER_USD.toFixed(2)} ETB
              </p>
            </div>
          </div>

          {/* Inline Portfolio Metrics */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-6 py-3.5 sm:py-4 border-t border-b border-[#EFF2F6]">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-[#526071]">Total Assets</p>
              <p className="font-mono text-xs sm:text-sm font-semibold text-[#0D1B2A] tabular-nums mt-1 whitespace-nowrap">
                {hideBalances ? '••••••' : totalWealthEtb.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                <span className="hidden sm:inline font-normal text-[#526071] ml-1">ETB</span>
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-[#526071]">Cards</p>
              <p className="font-mono text-xs sm:text-sm font-semibold text-[#0066CC] tabular-nums mt-1 whitespace-nowrap">
                {hideBalances ? '••••••' : totalCardBalance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                <span className="hidden sm:inline font-normal text-[#526071] ml-1">ETB</span>
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-[#526071]">Money In</p>
              <p className="font-mono text-xs sm:text-sm font-semibold text-[#0D8A5A] tabular-nums mt-1 whitespace-nowrap">
                {hideBalances ? '••••••' : `+${breakdown.totalInEtb.toLocaleString('en-US', { maximumFractionDigits: 0 })}`}
                <span className="hidden sm:inline font-normal text-[#526071] ml-1">ETB</span>
              </p>
            </div>
          </div>

          {/* 4 Primary Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenTopUp}
              className="min-h-[52px] rounded-xl bg-[#0066CC] text-white px-3 py-3 text-sm font-medium flex flex-col items-center justify-center gap-1.5 hover:bg-[#0052A3] transition-colors cursor-pointer"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span className="whitespace-nowrap">Add Funds</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('send')}
              className="min-h-[52px] rounded-xl bg-[#F5F7F9] text-[#0D1B2A] px-3 py-3 text-sm font-medium flex flex-col items-center justify-center gap-1.5 hover:bg-[#E8EDF3] transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#0066CC]" />
              <span className="whitespace-nowrap">Send</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pay')}
              className="min-h-[52px] rounded-xl bg-[#F5F7F9] text-[#0D1B2A] px-3 py-3 text-sm font-medium flex flex-col items-center justify-center gap-1.5 hover:bg-[#E8EDF3] transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-[#0066CC]" />
              <span className="whitespace-nowrap">Pay Bills</span>
            </button>
            <button
              type="button"
              onClick={onOpenQr}
              className="min-h-[52px] rounded-xl bg-[#F5F7F9] text-[#0D1B2A] px-3 py-3 text-sm font-medium flex flex-col items-center justify-center gap-1.5 hover:bg-[#E8EDF3] transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#0066CC]" />
              <span className="whitespace-nowrap">QR Pay</span>
            </button>
          </div>
        </section>

        {/* Flagship Mastercard Ethiopia Summary */}
        {primaryCard && (
          <section
            aria-label="Mastercard Ethiopia card summary"
            className="lg:col-span-5 bg-white border border-[#E2E7EE] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#0D1B2A]">
                  Mastercard Ethiopia
                </h2>
                <p className="text-xs text-[#526071]">
                  {primaryCard.status === 'active' ? 'Active' : 'Frozen'} · Spend worldwide
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('card')}
                className="text-xs font-semibold text-[#0066CC] hover:text-[#0052A3] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <MastercardVisual card={primaryCard} compact />

            <div className="flex items-center justify-between gap-4 pt-1">
              <div>
                <p className="text-xs text-[#526071]">Card Balance</p>
                <p className="font-mono text-base font-semibold text-[#0D1B2A] tabular-nums">
                  {maskValue(formatMoney(primaryCard.balanceEtb, 'ETB'))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onToggleCardFreeze(primaryCard.id)}
                className="h-9 px-3.5 rounded-lg border border-[#E2E7EE] text-xs font-medium text-[#0D1B2A] inline-flex items-center gap-1.5 hover:bg-[#F5F7F9] transition-colors whitespace-nowrap cursor-pointer"
              >
                {primaryCard.status === 'active' ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-[#526071]" />
                    Freeze
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-[#0D8A5A]" />
                    Unfreeze
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Quick Pay Grid */}
      <section aria-label="Pay anything shortcuts" className="bg-white border border-[#E2E7EE] rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0D1B2A]">
              Pay Local &amp; Global Services
            </h2>
            <p className="text-xs text-[#526071] mt-0.5">
              Ethiopian utilities, airtime, flights, and international sites in one tap
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pay')}
            className="text-xs font-semibold text-[#0066CC] hover:text-[#0052A3] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pay Anything
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {featuredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPayItem(item.id)}
              className="group min-h-[84px] p-3 rounded-xl border border-transparent hover:border-[#E2E7EE] hover:bg-[#F8FAFC] flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div
                className={`w-10 h-10 rounded-xl ${item.accentBg} ${item.accentText} font-display font-bold text-xs flex items-center justify-center shrink-0`}
              >
                {item.shortLabel}
              </div>
              <span className="text-xs font-medium text-[#0D1B2A] leading-tight line-clamp-2">
                {item.name.replace(' Utility', '').replace(' Ethiopia', '').replace(' & Cloud Hosting', '')}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Lower Split: Recent Activity + Spending Summary & Quick Send */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Recent transactions"
          className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-6"
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-bold text-[#0D1B2A]">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="text-xs font-semibold text-[#0066CC] hover:text-[#0052A3] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-[#0D1B2A]">No transactions yet</p>
              <p className="text-xs text-[#526071] mt-1">
                Add funds or pay a bill to see your history here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFF2F6]">
              {recentTx.map((tx) => {
                const isIn = tx.direction === 'in';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onSelectTransaction(tx)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isIn
                            ? 'bg-[#EBF7F2] text-[#0D8A5A]'
                            : tx.fundingSource === 'mastercard'
                            ? 'bg-[#EBF3FC] text-[#0066CC]'
                            : 'bg-[#F5F7F9] text-[#0D1B2A]'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : tx.fundingSource === 'mastercard' ? (
                          <CreditCard className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0D1B2A] truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-[#526071] truncate mt-0.5">
                          {tx.fundingSource === 'mastercard' ? 'Mastercard' : 'PWallet'} ·{' '}
                          {formatRelativeDate(tx.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isIn ? 'text-[#0D8A5A]' : 'text-[#0D1B2A]'
                        }`}
                      >
                        {isIn ? '+' : '-'}
                        {maskValue(formatMoney(tx.totalEtb, 'ETB'))}
                      </p>
                      {tx.originalCurrency === 'USD' && (
                        <p className="font-mono text-[11px] text-[#526071] tabular-nums">
                          {maskValue(formatMoney(tx.originalAmount, 'USD'))}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:col-span-5 space-y-6">
          {/* Spending Breakdown */}
          <section
            aria-label="Spending summary"
            className="bg-white border border-[#E2E7EE] rounded-2xl p-6"
          >
            <h2 className="font-display text-base font-bold text-[#0D1B2A] mb-4">
              Cash Flow Summary
            </h2>
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#EFF2F6]">
              <div>
                <p className="text-xs text-[#526071]">Money In</p>
                <p className="font-mono text-base font-semibold text-[#0D8A5A] tabular-nums mt-1">
                  {maskValue(formatMoney(breakdown.totalInEtb, 'ETB'))}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#526071]">Total Spent</p>
                <p className="font-mono text-base font-semibold text-[#0D1B2A] tabular-nums mt-1">
                  {maskValue(formatMoney(breakdown.totalOutEtb, 'ETB'))}
                </p>
              </div>
            </div>

            <div className="space-y-3 mt-4">
              {breakdown.categories.slice(0, 4).map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0D1B2A]">{cat.label}</span>
                    <span className="font-mono text-[#526071] tabular-nums">
                      {cat.percentage}% · {maskValue(formatMoney(cat.amountEtb, 'ETB'))}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EFF2F6] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(4, cat.percentage))}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Quick Send Contacts */}
          <section
            aria-label="Quick send contacts"
            className="bg-white border border-[#E2E7EE] rounded-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold text-[#0D1B2A]">
                Quick Send
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('send')}
                className="text-xs font-semibold text-[#0066CC] hover:text-[#0052A3] cursor-pointer"
              >
                All Transfers
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {contacts.slice(0, 4).map((ct) => {
                const initials = ct.name
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => onSelectContact(ct)}
                    className="p-3 rounded-xl border border-[#EFF2F6] hover:border-[#E2E7EE] hover:bg-[#F8FAFC] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#F1F5F9] text-[#0D1B2A] font-display text-[11px] font-bold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0D1B2A] truncate">{ct.name}</p>
                      <p className="text-[11px] text-[#526071] truncate">{ct.provider}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
