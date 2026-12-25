import {
  ArrowLeftRight,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCw,
  Unlock,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ETB_PER_USD } from '../data/ethiopiaCatalog';
import type {
  CardVariant,
  MastercardCard,
  WalletAccount,
  WalletTransaction,
} from '../types/wallet';
import {
  convertCurrency,
  formatMoney,
  formatRelativeDate,
  validateCardTopUp,
} from '../utils/walletLogic';
import { MastercardVisual } from './MastercardVisual';

interface CardHubViewProps {
  wallet: WalletAccount;
  cards: MastercardCard[];
  transactions: WalletTransaction[];
  onToggleFreeze: (cardId: string) => Promise<void>;
  onTopUpCard: (cardId: string, amountEtb: number) => Promise<void>;
  onUpdateControls: (
    cardId: string,
    patch: Pick<
      MastercardCard,
      'monthlyLimitEtb' | 'allowInternational' | 'allowOnline' | 'allowContactless' | 'allowAtm' | 'label'
    >
  ) => Promise<void>;
  onCreateCard: (label: string, variant: CardVariant) => Promise<void>;
  onSelectTransaction: (tx: WalletTransaction) => void;
  onGoPayWithCard: () => void;
}

export function CardHubView({
  wallet,
  cards,
  transactions,
  onToggleFreeze,
  onTopUpCard,
  onUpdateControls,
  onCreateCard,
  onSelectTransaction,
  onGoPayWithCard,
}: CardHubViewProps) {
  const [selectedCardId, setSelectedCardId] = useState(cards[0]?.id ?? '');
  const [revealed, setRevealed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('5000');
  const [topUpError, setTopUpError] = useState('');
  const [topUpSuccess, setTopUpSuccess] = useState('');
  const [fxAmount, setFxAmount] = useState('25');
  const [fxFrom, setFxFrom] = useState<'USD' | 'ETB'>('USD');
  const [newCardModalOpen, setNewCardModalOpen] = useState(false);
  const [newCardLabel, setNewCardLabel] = useState('Travel & Shopping');
  const [newCardVariant, setNewCardVariant] = useState<CardVariant>('virtual-global');
  const [newCardError, setNewCardError] = useState('');

  const activeCard = cards.find((c) => c.id === selectedCardId) ?? cards[0];
  const [limitDraft, setLimitDraft] = useState(activeCard?.monthlyLimitEtb ?? 100000);

  useEffect(() => {
    if (activeCard) {
      setLimitDraft(activeCard.monthlyLimitEtb);
    }
  }, [activeCard?.id, activeCard?.monthlyLimitEtb]);

  if (!activeCard) {
    return (
      <div className="bg-white border border-[#E2E7EE] rounded-2xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0D1B2A]">No Mastercard yet</p>
        <p className="text-sm text-[#526071] mt-1 mb-5">
          Issue a virtual Mastercard Ethiopia card to pay globally.
        </p>
        <button
          type="button"
          onClick={() => void onCreateCard('Global Virtual', 'virtual-global')}
          className="h-11 px-5 rounded-xl bg-[#0066CC] text-white text-sm font-semibold hover:bg-[#0052A3] cursor-pointer"
        >
          Issue Mastercard
        </button>
      </div>
    );
  }

  const cardTransactions = transactions.filter(
    (tx) => tx.cardId === activeCard.id || (tx.fundingSource === 'mastercard' && !tx.cardId)
  );
  const spentPct =
    activeCard.monthlyLimitEtb > 0
      ? Math.min(100, Math.round((activeCard.monthlySpentEtb / activeCard.monthlyLimitEtb) * 100))
      : 0;
  const usdCardBalance = convertCurrency(activeCard.balanceEtb, 'ETB', 'USD', ETB_PER_USD);
  const fxConverted = convertCurrency(
    Number(fxAmount) || 0,
    fxFrom,
    fxFrom === 'USD' ? 'ETB' : 'USD',
    ETB_PER_USD
  );

  const handleTopUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(topUpAmount);
    const check = validateCardTopUp(numeric, wallet.balanceEtb, activeCard);
    if (!check.ok) {
      setTopUpError(check.error ?? 'Unable to top up card.');
      setTopUpSuccess('');
      return;
    }
    setTopUpError('');
    await onTopUpCard(activeCard.id, numeric);
    setTopUpSuccess(`Moved ${formatMoney(numeric, 'ETB')} onto ${activeCard.label}.`);
    window.setTimeout(() => setTopUpSuccess(''), 3000);
  };

  const handleToggleSetting = async (
    key: 'allowInternational' | 'allowOnline' | 'allowContactless' | 'allowAtm'
  ) => {
    await onUpdateControls(activeCard.id, {
      monthlyLimitEtb: activeCard.monthlyLimitEtb,
      allowInternational: activeCard.allowInternational,
      allowOnline: activeCard.allowOnline,
      allowContactless: activeCard.allowContactless,
      allowAtm: activeCard.allowAtm,
      label: activeCard.label,
      [key]: !activeCard[key],
    });
  };

  const handleSaveLimit = async () => {
    await onUpdateControls(activeCard.id, {
      monthlyLimitEtb: limitDraft,
      allowInternational: activeCard.allowInternational,
      allowOnline: activeCard.allowOnline,
      allowContactless: activeCard.allowContactless,
      allowAtm: activeCard.allowAtm,
      label: activeCard.label,
    });
  };

  const handleCreateCardSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCardLabel.trim()) {
      setNewCardError('Enter a name for your card.');
      return;
    }
    setNewCardError('');
    await onCreateCard(newCardLabel.trim(), newCardVariant);
    setNewCardModalOpen(false);
    setNewCardLabel('');
  };

  const toggles: {
    key: 'allowInternational' | 'allowOnline' | 'allowContactless' | 'allowAtm';
    title: string;
    desc: string;
  }[] = [
    {
      key: 'allowInternational',
      title: 'International Payments',
      desc: 'USD & global merchants (Netflix, Amazon, AWS, flights)',
    },
    {
      key: 'allowOnline',
      title: 'Online & Subscriptions',
      desc: 'E-commerce websites and recurring billing',
    },
    {
      key: 'allowContactless',
      title: 'Contactless & POS Tap',
      desc: 'Tap to pay in Addis Ababa and international terminals',
    },
    {
      key: 'allowAtm',
      title: 'ATM Cash Withdrawals',
      desc: 'Withdraw Birr or foreign cash where Mastercard is accepted',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Card Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E7EE] rounded-xl"
          role="tablist"
          aria-label="Mastercard Ethiopia cards"
        >
          {cards.map((card) => {
            const active = card.id === activeCard.id;
            return (
              <button
                key={card.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setSelectedCardId(card.id);
                  setRevealed(false);
                  setFlipped(false);
                  setTopUpError('');
                  setTopUpSuccess('');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0D1B2A] text-white'
                    : 'text-[#526071] hover:text-[#0D1B2A] hover:bg-[#F5F7F9]'
                }`}
              >
                {card.label} · {card.last4}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setNewCardModalOpen(true)}
          className="h-10 px-4 rounded-xl border border-[#E2E7EE] bg-white text-[#0D1B2A] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F5F7F9] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#0066CC]" />
          New Mastercard
        </button>
      </div>

      {/* Main Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Visual Card + Quick Actions + Top-Up */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-5">
            <MastercardVisual
              card={activeCard}
              revealed={revealed}
              flipped={flipped}
              onToggleFlip={() => setFlipped((f) => !f)}
            />

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setRevealed((r) => !r)}
                className="h-11 rounded-xl border border-[#E2E7EE] text-xs font-semibold text-[#0D1B2A] inline-flex items-center justify-center gap-1.5 hover:bg-[#F5F7F9] transition-colors cursor-pointer whitespace-nowrap"
              >
                {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {revealed ? 'Hide' : 'Reveal'}
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="h-11 rounded-xl border border-[#E2E7EE] text-xs font-semibold text-[#0D1B2A] inline-flex items-center justify-center gap-1.5 hover:bg-[#F5F7F9] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" />
                {flipped ? 'Front' : 'Back / CVV'}
              </button>
              <button
                type="button"
                onClick={() => void onToggleFreeze(activeCard.id)}
                className={`h-11 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeCard.status === 'active'
                    ? 'border border-[#E2E7EE] text-[#0D1B2A] hover:bg-[#FEF5E7] hover:text-[#B45309]'
                    : 'bg-[#0D8A5A] text-white hover:bg-[#0B734B]'
                }`}
              >
                {activeCard.status === 'active' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Freeze
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    Unfreeze
                  </>
                )}
              </button>
            </div>

            <div className="pt-4 border-t border-[#EFF2F6] flex items-end justify-between gap-4">
              <div>
                <p className="text-xs text-[#526071]">Available Card Balance</p>
                <p className="font-display text-2xl font-bold text-[#0D1B2A] tabular-nums mt-0.5">
                  {formatMoney(activeCard.balanceEtb, 'ETB')}
                </p>
                <p className="font-mono text-xs text-[#526071] tabular-nums mt-0.5">
                  {formatMoney(usdCardBalance, 'USD')} equivalent
                </p>
              </div>
              <button
                type="button"
                onClick={onGoPayWithCard}
                className="h-10 px-4 rounded-xl bg-[#0066CC] text-white text-xs font-semibold hover:bg-[#0052A3] transition-colors whitespace-nowrap cursor-pointer"
              >
                Pay Anything
              </button>
            </div>
          </div>

          {/* Transfer from PWallet to Card */}
          <form
            onSubmit={(e) => void handleTopUpSubmit(e)}
            className="bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-bold text-[#0D1B2A]">
                Fund Mastercard from PWallet
              </h3>
              <p className="text-xs text-[#526071] mt-0.5 tabular-nums">
                Wallet available: {formatMoney(wallet.balanceEtb, 'ETB')} · Instant &amp; Free
              </p>
            </div>

            <div className="flex gap-2.5">
              <input
                type="number"
                aria-label="Top-up amount in ETB"
                min="50"
                step="0.01"
                value={topUpAmount}
                onChange={(e) => {
                  setTopUpAmount(e.target.value);
                  setTopUpError('');
                }}
                className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-[#E2E7EE] font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
              <button
                type="submit"
                className="h-11 px-5 rounded-xl bg-[#0D1B2A] text-white text-sm font-medium hover:bg-[#1E2F44] transition-colors whitespace-nowrap cursor-pointer"
              >
                Top Up
              </button>
            </div>

            {topUpError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {topUpError}
              </p>
            )}
            {topUpSuccess && (
              <p role="status" className="text-xs font-medium text-[#0D8A5A]">
                {topUpSuccess}
              </p>
            )}
          </form>
        </div>

        {/* Right: Limits, Controls & Live FX Converter */}
        <div className="lg:col-span-7 space-y-6">
          {/* Monthly Limit */}
          <section className="bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0D1B2A]">
                  Monthly Spending Limit
                </h3>
                <p className="text-xs text-[#526071] mt-0.5 tabular-nums">
                  {formatMoney(activeCard.monthlySpentEtb, 'ETB')} spent of{' '}
                  {formatMoney(activeCard.monthlyLimitEtb, 'ETB')} ({spentPct}%)
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#0066CC] tabular-nums">
                {spentPct}% used
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#EFF2F6] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  spentPct > 85 ? 'bg-[#B91C1C]' : 'bg-[#0066CC]'
                }`}
                style={{ width: `${spentPct}%` }}
              />
            </div>

            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="monthly-limit-range" className="text-[#526071] font-medium">
                  Adjust limit
                </label>
                <span className="font-mono font-semibold text-[#0D1B2A] tabular-nums">
                  {formatMoney(limitDraft, 'ETB')}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="monthly-limit-range"
                  type="range"
                  min={10000}
                  max={500000}
                  step={5000}
                  value={limitDraft}
                  onChange={(e) => setLimitDraft(Number(e.target.value))}
                  className="flex-1 accent-[#0066CC]"
                />
                <button
                  type="button"
                  disabled={limitDraft === activeCard.monthlyLimitEtb}
                  onClick={() => void handleSaveLimit()}
                  className="h-9 px-4 rounded-lg bg-[#0066CC] text-white text-xs font-semibold disabled:opacity-40 hover:bg-[#0052A3] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Save Limit
                </button>
              </div>
            </div>
          </section>

          {/* Security & Usage Switches */}
          <section className="bg-white border border-[#E2E7EE] rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-[#0D1B2A] mb-2">
              Card Controls &amp; Permissions
            </h3>
            <div className="divide-y divide-[#EFF2F6]">
              {toggles.map((item) => {
                const enabled = activeCard[item.key];
                return (
                  <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#0D1B2A]">{item.title}</p>
                      <p className="text-xs text-[#526071] mt-0.5">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={item.title}
                      onClick={() => void handleToggleSetting(item.key)}
                      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                        enabled ? 'bg-[#0066CC]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ETB <-> USD Live Rate Converter */}
          <section className="bg-white border border-[#E2E7EE] rounded-2xl p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0D1B2A]">
                  ETB ↔ USD Converter
                </h3>
                <p className="text-xs text-[#526071] tabular-nums">
                  Indicative rate: 1 USD = {ETB_PER_USD.toFixed(2)} ETB · 1.5% FX fee
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFxFrom((prev) => (prev === 'USD' ? 'ETB' : 'USD'))}
                aria-label="Swap conversion currencies"
                className="w-9 h-9 rounded-lg border border-[#E2E7EE] flex items-center justify-center text-[#0D1B2A] hover:bg-[#F5F7F9] cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="fx-input" className="block text-xs text-[#526071] mb-1">
                  You enter ({fxFrom})
                </label>
                <input
                  id="fx-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={fxAmount}
                  onChange={(e) => setFxAmount(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] font-mono text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
                />
              </div>
              <div>
                <p className="text-xs text-[#526071] mb-1">
                  Converted ({fxFrom === 'USD' ? 'ETB' : 'USD'})
                </p>
                <div className="h-11 px-3.5 rounded-xl bg-[#F5F7F9] border border-[#E2E7EE] flex items-center font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                  {formatMoney(fxConverted, fxFrom === 'USD' ? 'ETB' : 'USD')}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Card Activity */}
      <section className="bg-white border border-[#E2E7EE] rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-[#0D1B2A] mb-3">
          {activeCard.label} Card Transactions
        </h3>
        {cardTransactions.length === 0 ? (
          <p className="text-sm text-[#526071] py-6 text-center">
            No transactions on this card yet. Use Pay Anything to make your first global or local payment.
          </p>
        ) : (
          <div className="divide-y divide-[#EFF2F6]">
            {cardTransactions.slice(0, 8).map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onSelectTransaction(tx)}
                className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#EBF3FC] text-[#0066CC] flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0D1B2A] truncate">{tx.title}</p>
                    <p className="text-xs text-[#526071] truncate">
                      {tx.counterparty} · {formatRelativeDate(tx.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-semibold text-[#0D1B2A] tabular-nums">
                    -{formatMoney(tx.totalEtb, 'ETB')}
                  </p>
                  {tx.originalCurrency === 'USD' && (
                    <p className="font-mono text-[11px] text-[#526071] tabular-nums">
                      {formatMoney(tx.originalAmount, 'USD')}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Create New Mastercard Modal */}
      {newCardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D1B2A]/45 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-card-title"
          onClick={() => setNewCardModalOpen(false)}
        >
          <form
            onSubmit={(e) => void handleCreateCardSubmit(e)}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EE] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="new-card-title" className="font-display text-base font-bold text-[#0D1B2A]">
                Issue New Mastercard Ethiopia
              </h3>
              <button
                type="button"
                onClick={() => setNewCardModalOpen(false)}
                aria-label="Close new card modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#F5F7F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="new-card-label" className="block text-xs font-medium text-[#526071] mb-1.5">
                Card Label
              </label>
              <input
                id="new-card-label"
                type="text"
                maxLength={40}
                value={newCardLabel}
                onChange={(e) => setNewCardLabel(e.target.value)}
                placeholder="e.g. Subscriptions or Travel"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setNewCardVariant('virtual-global')}
                className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                  newCardVariant === 'virtual-global'
                    ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                    : 'border-[#E2E7EE]'
                }`}
              >
                <p className="text-xs font-semibold text-[#0D1B2A]">Virtual Global</p>
                <p className="text-[11px] text-[#526071] mt-1">Instant online &amp; USD payments</p>
              </button>
              <button
                type="button"
                onClick={() => setNewCardVariant('physical-ethiopia')}
                className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                  newCardVariant === 'physical-ethiopia'
                    ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                    : 'border-[#E2E7EE]'
                }`}
              >
                <p className="text-xs font-semibold text-[#0D1B2A]">Physical Ethiopia</p>
                <p className="text-[11px] text-[#526071] mt-1">POS tap, ATM &amp; local retail</p>
              </button>
            </div>
            {newCardError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {newCardError}
              </p>
            )}
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#0066CC] text-white text-sm font-semibold hover:bg-[#0052A3] cursor-pointer"
            >
              Issue Card Now
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
