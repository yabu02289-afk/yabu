import { CreditCard, Globe2, PlusCircle, Search, Wallet } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ETB_PER_USD, PAY_CATALOG } from '../data/ethiopiaCatalog';
import type {
  CurrencyCode,
  FundingSource,
  MastercardCard,
  PayCatalogItem,
  PaymentInput,
  WalletAccount,
} from '../types/wallet';
import {
  calculatePaymentQuote,
  formatMoney,
  validatePaymentRequest,
} from '../utils/walletLogic';

interface PayAnythingViewProps {
  wallet: WalletAccount;
  cards: MastercardCard[];
  initialItemId?: string | null;
  preferCard?: boolean;
  onPay: (input: PaymentInput) => Promise<void>;
}

type GroupFilter = 'all' | 'utilities' | 'telecom' | 'global' | 'travel';

export function PayAnythingView({
  wallet,
  cards,
  initialItemId,
  preferCard = false,
  onPay,
}: PayAnythingViewProps) {
  const [group, setGroup] = useState<GroupFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<PayCatalogItem | 'custom'>(() => {
    if (initialItemId) {
      return PAY_CATALOG.find((i) => i.id === initialItemId) ?? 'custom';
    }
    return preferCard ? PAY_CATALOG.find((i) => i.id === 'netflix') ?? 'custom' : PAY_CATALOG[0];
  });

  const [merchantName, setMerchantName] = useState('');
  const [accountRef, setAccountRef] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('ETB');
  const [amountInput, setAmountInput] = useState('750');
  const [fundingSource, setFundingSource] = useState<FundingSource>(
    preferCard ? 'mastercard' : 'wallet'
  );
  const [cardId, setCardId] = useState(cards[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialItemId) {
      const found = PAY_CATALOG.find((i) => i.id === initialItemId);
      if (found) {
        applyItemSelection(found);
      }
    }
  }, [initialItemId]);

  useEffect(() => {
    if (selectedItem !== 'custom') {
      applyItemSelection(selectedItem);
    } else if (!merchantName) {
      setMerchantName('');
      setAccountRef('');
      setCurrency('USD');
      setFundingSource('mastercard');
      setAmountInput('25');
    }
  }, []);

  const applyItemSelection = (item: PayCatalogItem | 'custom') => {
    setSelectedItem(item);
    setError('');
    if (item === 'custom') {
      setMerchantName('');
      setAccountRef('');
      setCurrency('USD');
      setFundingSource('mastercard');
      setAmountInput('25');
      return;
    }
    setMerchantName(item.name);
    setAccountRef('');
    setCurrency(item.defaultCurrency);
    setFundingSource(item.recommendedSource);
    setAmountInput(String(item.presetAmounts[0] ?? 500));
    if (item.defaultCurrency === 'USD' && cards[0]) {
      setCardId(cards[0].id);
    }
  };

  const filteredItems = PAY_CATALOG.filter((item) => {
    if (group !== 'all' && item.group !== group) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  const isCustom = selectedItem === 'custom';
  const activeCard = cards.find((c) => c.id === cardId) ?? cards[0];
  const isInternational =
    currency === 'USD' || (!isCustom && selectedItem.isInternational);
  const isOnline = isCustom ? true : selectedItem.isOnline;

  const numericAmount = Number(amountInput) || 0;
  const quote = calculatePaymentQuote(
    numericAmount,
    currency,
    fundingSource,
    isInternational,
    ETB_PER_USD
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload: PaymentInput = {
      title: isCustom ? merchantName.trim() : selectedItem.name,
      counterparty: accountRef.trim(),
      category: isCustom
        ? currency === 'USD'
          ? 'global-card'
          : 'merchant'
        : selectedItem.category,
      amount: numericAmount,
      currency,
      fundingSource,
      cardId: activeCard?.id,
      note: note.trim(),
      isInternational,
      isOnline,
    };

    const validation = validatePaymentRequest(payload, wallet, cards, ETB_PER_USD);
    if (!validation.ok) {
      setError(validation.error ?? 'Check your payment details.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onPay(payload);
      setAccountRef('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const groupTabs: { id: GroupFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'utilities', label: 'Utilities' },
    { id: 'telecom', label: 'Telecom' },
    { id: 'global', label: 'Global Online' },
    { id: 'travel', label: 'Travel & Local' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Catalog of Anything You Can Pay */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-[#E2E7EE] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#526071] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search bills, merchants, or global sites"
                placeholder="Search EEU, Netflix, Airlines, Safaricom..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F5F7F9] border border-transparent text-sm text-[#0D1B2A] focus:bg-white focus:border-[#0066CC] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => applyItemSelection('custom')}
              className={`h-11 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCustom
                  ? 'bg-[#0D1B2A] text-white'
                  : 'bg-[#EBF3FC] text-[#0066CC] hover:bg-[#DCE9F8]'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              Pay Any Merchant
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Payment categories">
            {groupTabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={group === tab.id}
                onClick={() => setGroup(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  group === tab.id
                    ? 'bg-[#0D1B2A] text-white'
                    : 'bg-[#F5F7F9] text-[#526071] hover:text-[#0D1B2A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const active = selectedItem !== 'custom' && selectedItem.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyItemSelection(item)}
                className={`p-4 rounded-2xl border text-left transition-colors flex items-start gap-3.5 cursor-pointer ${
                  active
                    ? 'border-[#0066CC] bg-[#EBF3FC]/55'
                    : 'border-[#E2E7EE] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl ${item.accentBg} ${item.accentText} font-display font-bold text-xs flex items-center justify-center shrink-0`}
                >
                  {item.shortLabel}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0D1B2A] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#526071] mt-0.5 line-clamp-2">
                    {item.description}
                  </p>
                  <p className="text-[11px] text-[#526071] mt-1.5 flex items-center gap-1">
                    {item.isInternational && <Globe2 className="w-3 h-3 text-[#0066CC]" />}
                    <span>{item.defaultCurrency}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.recommendedSource === 'mastercard' ? 'Mastercard' : 'PWallet'}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {filteredItems.length === 0 && (
          <div className="bg-white border border-[#E2E7EE] rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-[#0D1B2A]">No matching service found</p>
            <p className="text-xs text-[#526071] mt-1 mb-4">
              You can still pay any Ethiopian or international merchant directly.
            </p>
            <button
              type="button"
              onClick={() => applyItemSelection('custom')}
              className="h-10 px-4 rounded-xl bg-[#0066CC] text-white text-xs font-semibold cursor-pointer"
            >
              Pay Custom Merchant
            </button>
          </div>
        )}
      </div>

      {/* Right: Universal Checkout Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="lg:col-span-5 bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-5 lg:sticky lg:top-6"
      >
        <div>
          <p className="text-xs font-medium text-[#0066CC] mb-1">
            {isCustom ? 'Universal Checkout' : selectedItem.group === 'global' ? 'Global Mastercard Payment' : 'Direct Bill Payment'}
          </p>
          <h2 className="font-display text-xl font-bold text-[#0D1B2A]">
            {isCustom ? 'Pay Any Website or Merchant' : selectedItem.name}
          </h2>
        </div>

        {isCustom && (
          <div>
            <label htmlFor="custom-merchant-name" className="block text-xs font-medium text-[#526071] mb-1.5">
              Merchant / Website / Service Name
            </label>
            <input
              id="custom-merchant-name"
              type="text"
              maxLength={80}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="e.g. Shein, Apple Store, School Fees"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
            />
          </div>
        )}

        <div>
          <label htmlFor="pay-account-ref" className="block text-xs font-medium text-[#526071] mb-1.5">
            {isCustom ? 'Invoice / Account / Order Reference' : selectedItem.accountLabel}
          </label>
          <input
            id="pay-account-ref"
            type="text"
            maxLength={80}
            value={accountRef}
            onChange={(e) => {
              setAccountRef(e.target.value);
              setError('');
            }}
            placeholder={
              isCustom ? 'e.g. INV-2026-8812 or domain.com' : selectedItem.accountPlaceholder
            }
            className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="pay-amount" className="text-xs font-medium text-[#526071]">
              Amount
            </label>
            <div className="inline-flex rounded-lg bg-[#F5F7F9] p-0.5">
              {(['ETB', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setCurrency(code);
                    if (code === 'USD') {
                      setFundingSource('mastercard');
                    }
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    currency === code
                      ? 'bg-white text-[#0D1B2A] shadow-sm'
                      : 'text-[#526071]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
          <input
            id="pay-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setError('');
            }}
            className="w-full h-12 px-4 rounded-xl border border-[#E2E7EE] font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
          />
          {!isCustom && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {selectedItem.presetAmounts.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmountInput(String(preset));
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums cursor-pointer ${
                    Number(amountInput) === preset
                      ? 'bg-[#0D1B2A] text-white'
                      : 'bg-[#F5F7F9] text-[#0D1B2A] hover:bg-[#E8EDF3]'
                  }`}
                >
                  {currency === 'USD' ? `$${preset}` : `${preset} ETB`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Funding Source */}
        <div>
          <p className="text-xs font-medium text-[#526071] mb-2">Pay With</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFundingSource('wallet');
                setError('');
              }}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                fundingSource === 'wallet'
                  ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                  : 'border-[#E2E7EE] hover:bg-[#F5F7F9]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0D1B2A]">
                <Wallet className="w-3.5 h-3.5 text-[#0066CC]" />
                PWallet
              </div>
              <p className="font-mono text-[11px] text-[#526071] mt-1 tabular-nums">
                {formatMoney(wallet.balanceEtb, 'ETB')}
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setFundingSource('mastercard');
                setError('');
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
              <p className="font-mono text-[11px] text-[#526071] mt-1 tabular-nums">
                {activeCard ? formatMoney(activeCard.balanceEtb, 'ETB') : 'No card'}
              </p>
            </button>
          </div>

          {fundingSource === 'mastercard' && cards.length > 0 && (
            <div className="mt-2.5">
              <label htmlFor="pay-card-select" className="sr-only">
                Select Mastercard Ethiopia card
              </label>
              <select
                id="pay-card-select"
                value={activeCard?.id ?? ''}
                onChange={(e) => setCardId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E7EE] text-xs font-medium text-[#0D1B2A] bg-white"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} · •••• {c.last4} ({formatMoney(c.balanceEtb, 'ETB')})
                    {c.status === 'frozen' ? ' — Frozen' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="pay-note" className="block text-xs font-medium text-[#526071] mb-1.5">
            Note (Optional)
          </label>
          <input
            id="pay-note"
            type="text"
            maxLength={140}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a memo for your receipt"
            className="w-full h-10 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
          />
        </div>

        {/* Live Quote Breakdown */}
        <div className="p-4 rounded-xl bg-[#F5F7F9] space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[#526071]">Amount in ETB</span>
            <span className="font-mono font-medium text-[#0D1B2A] tabular-nums">
              {formatMoney(quote.amountEtb, 'ETB')}
            </span>
          </div>
          {currency === 'USD' && (
            <div className="flex justify-between">
              <span className="text-[#526071]">Exchange Rate</span>
              <span className="font-mono text-[#526071] tabular-nums">
                1 USD = {ETB_PER_USD.toFixed(2)} ETB
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[#526071]">Service / FX Fee</span>
            <span className="font-mono font-medium text-[#0D1B2A] tabular-nums">
              {quote.feeEtb === 0 ? 'Free' : formatMoney(quote.feeEtb, 'ETB')}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#E2E7EE] text-sm font-semibold text-[#0D1B2A]">
            <span>Total Debit</span>
            <span className="font-mono tabular-nums">{formatMoney(quote.totalEtb, 'ETB')}</span>
          </div>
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
          {submitting ? 'Processing Payment...' : `Pay ${formatMoney(quote.totalEtb, 'ETB')}`}
        </button>
      </form>
    </div>
  );
}
