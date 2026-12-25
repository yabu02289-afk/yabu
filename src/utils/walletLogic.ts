import { ETB_PER_USD } from '../data/ethiopiaCatalog';
import type {
  CurrencyCode,
  MastercardCard,
  PaymentInput,
  QuoteBreakdown,
  TransactionCategory,
  TransferProvider,
  ValidationResult,
  WalletAccount,
  WalletTransaction,
} from '../types/wallet';

export function roundMoney(value: number): number {
  const epsilon = 1e-8;
  return Math.round(value * 100 + Math.sign(value) * epsilon) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'ETB'): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  return currency === 'USD' ? `$${formatted}` : `${formatted} ETB`;
}

export function formatCompactEtb(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${formatted} ETB`;
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rate: number = ETB_PER_USD
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (from === to) return roundMoney(amount);
  if (from === 'USD' && to === 'ETB') {
    return roundMoney(amount * rate);
  }
  return roundMoney(amount / rate);
}

export function calculateTransferFeeEtb(provider: TransferProvider, amountEtb: number): number {
  if (!Number.isFinite(amountEtb) || amountEtb <= 0) return 0;
  if (provider === 'PWallet' || provider === 'telebirr') {
    return 0;
  }
  // Low flat-floor interbank fee for Ethiopian banks (0.25%, min 5 ETB, max 45 ETB)
  return roundMoney(Math.min(45, Math.max(5, amountEtb * 0.0025)));
}

export function calculatePaymentQuote(
  amount: number,
  currency: CurrencyCode,
  fundingSource: 'wallet' | 'mastercard',
  isInternational: boolean,
  rate: number = ETB_PER_USD
): QuoteBreakdown {
  const cleanAmount = roundMoney(Number.isFinite(amount) && amount > 0 ? amount : 0);
  const exchangeRate = currency === 'USD' ? rate : 1;
  const amountEtb = convertCurrency(cleanAmount, currency, 'ETB', rate);
  const feeEtb =
    currency === 'USD' || (fundingSource === 'mastercard' && isInternational)
      ? roundMoney(amountEtb * 0.015)
      : 0;
  return {
    originalAmount: cleanAmount,
    originalCurrency: currency,
    amountEtb,
    feeEtb,
    totalEtb: roundMoney(amountEtb + feeEtb),
    exchangeRate,
  };
}

export function normalizeEthiopianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (/^\+251[79]\d{8}$/.test(cleaned)) return cleaned;
  if (/^251[79]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[79]\d{8}$/.test(cleaned)) return `+251${cleaned.slice(1)}`;
  if (/^[79]\d{8}$/.test(cleaned)) return `+251${cleaned}`;
  return cleaned;
}

export function isValidEthiopianPhone(raw: string): boolean {
  const normalized = normalizeEthiopianPhone(raw);
  return /^\+251[79]\d{8}$/.test(normalized);
}

export function isValidAccountOrPhone(provider: TransferProvider, raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (provider === 'PWallet' || provider === 'telebirr') {
    return isValidEthiopianPhone(trimmed);
  }
  const digitsOnly = trimmed.replace(/\s/g, '');
  return /^\d{7,18}$/.test(digitsOnly);
}

export function validatePaymentRequest(
  input: PaymentInput,
  wallet: WalletAccount,
  cards: MastercardCard[],
  rate: number = ETB_PER_USD
): ValidationResult {
  if (!input.title.trim()) {
    return { ok: false, error: 'Enter a merchant or bill name.' };
  }
  if (!input.counterparty.trim()) {
    return { ok: false, error: 'Enter the account, meter, phone, or merchant reference.' };
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Enter an amount greater than 0.' };
  }

  const isInternational = Boolean(input.isInternational || input.currency === 'USD');
  const isOnline = input.isOnline !== false;
  const quote = calculatePaymentQuote(
    input.amount,
    input.currency,
    input.fundingSource,
    isInternational,
    rate
  );

  if (input.fundingSource === 'wallet') {
    if (input.currency === 'USD') {
      return {
        ok: false,
        error: 'Use your Mastercard Ethiopia card to pay USD international merchants.',
      };
    }
    if (quote.totalEtb > wallet.balanceEtb) {
      return {
        ok: false,
        error: `Insufficient wallet balance. Need ${formatMoney(quote.totalEtb, 'ETB')}.`,
      };
    }
    return { ok: true };
  }

  const card = cards.find((c) => c.id === input.cardId) ?? cards[0];
  if (!card) {
    return { ok: false, error: 'Select a Mastercard Ethiopia card.' };
  }
  if (card.status === 'frozen') {
    return {
      ok: false,
      error: `${card.label} Mastercard is frozen. Unfreeze it in Card controls to pay.`,
    };
  }
  if (isInternational && !card.allowInternational) {
    return {
      ok: false,
      error: 'International payments are turned off for this Mastercard.',
    };
  }
  if (isOnline && !card.allowOnline) {
    return {
      ok: false,
      error: 'Online payments are turned off for this Mastercard.',
    };
  }
  if (card.monthlySpentEtb + quote.totalEtb > card.monthlyLimitEtb) {
    return {
      ok: false,
      error: `This payment exceeds your monthly limit of ${formatMoney(card.monthlyLimitEtb, 'ETB')}.`,
    };
  }
  if (quote.totalEtb > card.balanceEtb) {
    return {
      ok: false,
      error: `Insufficient balance on ${card.label} card. Top up from your PWallet balance.`,
    };
  }

  return { ok: true };
}

export function validateTransferRequest(
  recipientName: string,
  phoneOrAccount: string,
  provider: TransferProvider,
  amountEtb: number,
  walletBalanceEtb: number
): ValidationResult {
  if (!recipientName.trim()) {
    return { ok: false, error: 'Enter the recipient name.' };
  }
  if (!isValidAccountOrPhone(provider, phoneOrAccount)) {
    return {
      ok: false,
      error:
        provider === 'PWallet' || provider === 'telebirr'
          ? 'Enter a valid Ethiopian mobile number (+251 9... or +251 7...).'
          : 'Enter a valid bank account number (7 to 18 digits).',
    };
  }
  if (!Number.isFinite(amountEtb) || amountEtb <= 0) {
    return { ok: false, error: 'Enter an amount greater than 0 ETB.' };
  }
  const fee = calculateTransferFeeEtb(provider, amountEtb);
  const total = roundMoney(amountEtb + fee);
  if (total > walletBalanceEtb) {
    return {
      ok: false,
      error: `Insufficient balance. Total with fee is ${formatMoney(total, 'ETB')}.`,
    };
  }
  return { ok: true };
}

export function validateCardTopUp(
  amountEtb: number,
  walletBalanceEtb: number,
  card: MastercardCard
): ValidationResult {
  if (!Number.isFinite(amountEtb) || amountEtb < 50) {
    return { ok: false, error: 'Minimum card top-up is 50 ETB.' };
  }
  if (amountEtb > walletBalanceEtb) {
    return {
      ok: false,
      error: `Insufficient PWallet balance (${formatMoney(walletBalanceEtb, 'ETB')}).`,
    };
  }
  if (card.status === 'frozen') {
    return { ok: false, error: 'Unfreeze this card before adding funds.' };
  }
  return { ok: true };
}

// Compute Luhn check digit so virtual card numbers pass standard format checks
export function computeLuhnCheckDigit(prefix15: string): number {
  let sum = 0;
  for (let i = 0; i < prefix15.length; i += 1) {
    let digit = Number(prefix15[prefix15.length - 1 - i]);
    if (i % 2 === 0) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return (10 - (sum % 10)) % 10;
}

// Deterministic client-side demo virtual card details derived safely without persisting PAN/CVV
// Always preserves the card's exact last4 digits while producing a Luhn-valid 16-digit PAN
export function deriveDisplayCardDetails(card: MastercardCard): {
  fullPan: string;
  cvv: string;
} {
  let seed = 0;
  for (let i = 0; i < card.id.length; i += 1) {
    seed = (seed * 31 + card.id.charCodeAt(i)) % 1000000;
  }
  const bin = card.variant === 'virtual-global' ? '524819' : '553174';
  const last4Digits = card.last4.replace(/\D/g, '').padStart(4, '0').slice(-4);
  const targetCheck = Number(last4Digits[3]);
  const last4Prefix = last4Digits.slice(0, 3);
  const baseMiddle = (seed % 900000) + 100000;

  let chosenMiddle = String(baseMiddle).slice(0, 6);
  for (let offset = 0; offset < 10; offset += 1) {
    const candidateMiddle = String(((baseMiddle + offset) % 900000) + 100000).slice(0, 6);
    const prefix15 = `${bin}${candidateMiddle}${last4Prefix}`;
    if (computeLuhnCheckDigit(prefix15) === targetCheck) {
      chosenMiddle = candidateMiddle;
      break;
    }
  }

  const raw16 = `${bin}${chosenMiddle}${last4Digits}`;
  const fullPan = raw16.replace(/(.{4})/g, '$1 ').trim();
  const cvv = String(((seed * 7 + 137) % 900) + 100);
  return { fullPan, cvv };
}

export function generateMaskedMastercard(seedString: string, variant: 'virtual-global' | 'physical-ethiopia'): {
  maskedPan: string;
  last4: string;
  expiry: string;
} {
  let hash = 0;
  for (let i = 0; i < seedString.length; i += 1) {
    hash = (hash * 33 + seedString.charCodeAt(i)) % 9999;
  }
  const prefix = variant === 'virtual-global' ? '5248' : '5531';
  const last4 = String(1000 + (hash % 9000));
  const nowYear = new Date().getFullYear() + 4;
  const month = String((hash % 12) + 1).padStart(2, '0');
  const yy = String(nowYear % 100).padStart(2, '0');
  return {
    maskedPan: `${prefix} •••• •••• ${last4}`,
    last4,
    expiry: `${month}/${yy}`,
  };
}

export function generateReference(prefix = 'PW'): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const suffix = `${chars[Math.floor(Math.random() * chars.length)]}${
    chars[Math.floor(Math.random() * chars.length)]
  }`;
  return `${prefix}-${num}-${suffix}`;
}

export type ActivityFilter = 'all' | 'in' | 'out' | 'bills' | 'mastercard';

export function filterTransactions(
  transactions: WalletTransaction[],
  filter: ActivityFilter,
  searchQuery: string
): WalletTransaction[] {
  const q = searchQuery.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (filter === 'in' && tx.direction !== 'in') return false;
    if (filter === 'out' && tx.direction !== 'out') return false;
    if (
      filter === 'bills' &&
      tx.category !== 'bill' &&
      tx.category !== 'telecom' &&
      tx.category !== 'merchant'
    ) {
      return false;
    }
    if (filter === 'mastercard' && tx.fundingSource !== 'mastercard' && tx.category !== 'card-transfer') {
      return false;
    }
    if (!q) return true;
    return (
      tx.title.toLowerCase().includes(q) ||
      tx.counterparty.toLowerCase().includes(q) ||
      tx.reference.toLowerCase().includes(q) ||
      tx.note.toLowerCase().includes(q)
    );
  });
}

export interface CategorySummary {
  category: TransactionCategory;
  label: string;
  amountEtb: number;
  percentage: number;
  color: string;
}

const CATEGORY_META: Record<TransactionCategory, { label: string; color: string }> = {
  'global-card': { label: 'Global Mastercard', color: '#0066CC' },
  bill: { label: 'Utilities & Bills', color: '#0D8A5A' },
  transfer: { label: 'Transfers', color: '#1E293B' },
  telecom: { label: 'Airtime & Data', color: '#D97706' },
  merchant: { label: 'Merchants & QR', color: '#475569' },
  'card-transfer': { label: 'Card Funding', color: '#64748B' },
  topup: { label: 'Deposits', color: '#0D8A5A' },
};

export function computeSpendingBreakdown(transactions: WalletTransaction[]): {
  totalInEtb: number;
  totalOutEtb: number;
  categories: CategorySummary[];
} {
  let totalInEtb = 0;
  let totalOutEtb = 0;
  const buckets = new Map<TransactionCategory, number>();

  for (const tx of transactions) {
    if (tx.direction === 'in') {
      totalInEtb += tx.totalEtb;
    } else if (tx.category !== 'card-transfer') {
      totalOutEtb += tx.totalEtb;
      buckets.set(tx.category, (buckets.get(tx.category) ?? 0) + tx.totalEtb);
    }
  }

  const categories: CategorySummary[] = Array.from(buckets.entries())
    .map(([category, amountEtb]) => ({
      category,
      label: CATEGORY_META[category].label,
      amountEtb: roundMoney(amountEtb),
      percentage: totalOutEtb > 0 ? Math.round((amountEtb / totalOutEtb) * 100) : 0,
      color: CATEGORY_META[category].color,
    }))
    .sort((a, b) => b.amountEtb - a.amountEtb);

  return {
    totalInEtb: roundMoney(totalInEtb),
    totalOutEtb: roundMoney(totalOutEtb),
    categories,
  };
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
