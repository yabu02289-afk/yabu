export type NavTab = 'overview' | 'pay' | 'card' | 'send' | 'activity';

export type CurrencyCode = 'ETB' | 'USD';

export type CardVariant = 'virtual-global' | 'physical-ethiopia';

export type CardStatus = 'active' | 'frozen';

export type FundingSource = 'wallet' | 'mastercard';

export type TransactionCategory =
  | 'topup'
  | 'transfer'
  | 'bill'
  | 'telecom'
  | 'merchant'
  | 'global-card'
  | 'card-transfer';

export type TransactionDirection = 'in' | 'out';

export type TransactionStatus = 'completed' | 'pending' | 'failed';

export type TransferProvider =
  | 'PWallet'
  | 'telebirr'
  | 'CBE'
  | 'Dashen Bank'
  | 'Awash Bank'
  | 'Bank of Abyssinia'
  | 'Cooperative Bank'
  | 'Wegagen Bank';

export interface WalletAccount {
  ownerId: string;
  displayName: string;
  phoneNumber: string;
  balanceEtb: number;
  currency: 'ETB';
  kycTier: 'Standard' | 'Verified';
  createdAt: string;
  updatedAt: string;
}

export interface MastercardCard {
  id: string;
  ownerId: string;
  label: string;
  holderName: string;
  brand: 'Mastercard';
  variant: CardVariant;
  maskedPan: string;
  last4: string;
  expiry: string;
  balanceEtb: number;
  monthlyLimitEtb: number;
  monthlySpentEtb: number;
  status: CardStatus;
  allowInternational: boolean;
  allowOnline: boolean;
  allowContactless: boolean;
  allowAtm: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransaction {
  id: string;
  ownerId: string;
  reference: string;
  title: string;
  counterparty: string;
  category: TransactionCategory;
  direction: TransactionDirection;
  fundingSource: FundingSource;
  cardId?: string;
  originalAmount: number;
  originalCurrency: CurrencyCode;
  amountEtb: number;
  feeEtb: number;
  totalEtb: number;
  exchangeRate: number;
  status: TransactionStatus;
  note: string;
  createdAt: string;
}

export interface SavedContact {
  id: string;
  ownerId: string;
  name: string;
  phoneOrAccount: string;
  provider: TransferProvider;
  createdAt: string;
}

export interface PayCatalogItem {
  id: string;
  name: string;
  shortLabel: string;
  group: 'utilities' | 'telecom' | 'global' | 'travel';
  category: TransactionCategory;
  defaultCurrency: CurrencyCode;
  accountLabel: string;
  accountPlaceholder: string;
  presetAmounts: number[];
  recommendedSource: FundingSource;
  description: string;
  accentBg: string;
  accentText: string;
  isInternational: boolean;
  isOnline: boolean;
}

export interface WalletSnapshot {
  wallet: WalletAccount;
  cards: MastercardCard[];
  transactions: WalletTransaction[];
  contacts: SavedContact[];
}

export interface PaymentInput {
  title: string;
  counterparty: string;
  category: TransactionCategory;
  amount: number;
  currency: CurrencyCode;
  fundingSource: FundingSource;
  cardId?: string;
  note?: string;
  isInternational?: boolean;
  isOnline?: boolean;
}

export interface TransferInput {
  recipientName: string;
  phoneOrAccount: string;
  provider: TransferProvider;
  amountEtb: number;
  note?: string;
  saveContact?: boolean;
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

export interface QuoteBreakdown {
  originalAmount: number;
  originalCurrency: CurrencyCode;
  amountEtb: number;
  feeEtb: number;
  totalEtb: number;
  exchangeRate: number;
}
