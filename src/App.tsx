import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CreditCard,
  Home,
  LayoutGrid,
  ListOrdered,
  Plus,
  Send,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { ActivityView } from './components/ActivityView';
import { CardHubView } from './components/CardHubView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { PayAnythingView } from './components/PayAnythingView';
import { QrPayModal } from './components/QrPayModal';
import { ReceiptDrawer } from './components/ReceiptDrawer';
import { SendMoneyView } from './components/SendMoneyView';
import { TopUpModal } from './components/TopUpModal';
import { CARD_IMAGES, ETB_PER_USD } from './data/ethiopiaCatalog';
import { auth, googleProvider } from './firebase';
import {
  commitCardSpendAndTx,
  commitCardTopUpFromWallet,
  commitWalletBalanceAndTx,
  createNewCardRemote,
  deleteContactRemote,
  fetchUserSnapshot,
  loadGuestSnapshot,
  provisionUserWalletWithSeed,
  resetGuestSnapshot,
  saveGuestSnapshot,
  updateCardControlsRemote,
  updateCardStatusRemote,
} from './services/walletStore';
import type {
  CardVariant,
  MastercardCard,
  NavTab,
  PaymentInput,
  SavedContact,
  TransferInput,
  WalletSnapshot,
  WalletTransaction,
} from './types/wallet';
import {
  calculatePaymentQuote,
  calculateTransferFeeEtb,
  generateMaskedMastercard,
  generateReference,
  normalizeEthiopianPhone,
  roundMoney,
  validateCardTopUp,
  validatePaymentRequest,
  validateTransferRequest,
} from './utils/walletLogic';

const NAV_ITEMS: { id: NavTab; label: string; mobileLabel: string; icon: typeof Home }[] = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Home', icon: Home },
  { id: 'pay', label: 'Pay Anything', mobileLabel: 'Pay', icon: LayoutGrid },
  { id: 'card', label: 'Mastercard', mobileLabel: 'Card', icon: CreditCard },
  { id: 'send', label: 'Send & Request', mobileLabel: 'Send', icon: Send },
  { id: 'activity', label: 'Activity', mobileLabel: 'Activity', icon: ListOrdered },
];

const PAGE_TITLES: Record<NavTab, string> = {
  overview: 'Overview',
  pay: 'Pay Anything',
  card: 'Mastercard Ethiopia',
  send: 'Send & Request',
  activity: 'Activity & Receipts',
};

function PWalletApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<WalletSnapshot>(() => loadGuestSnapshot());
  const [isCloudSynced, setIsCloudSynced] = useState(false);

  const [selectedReceipt, setSelectedReceipt] = useState<WalletTransaction | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedPayItemId, setSelectedPayItemId] = useState<string | null>(null);
  const [preferCardInPay, setPreferCardInPay] = useState(false);
  const [selectedSendContact, setSelectedSendContact] = useState<SavedContact | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2800);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsCloudSynced(false);
        setSnapshot(loadGuestSnapshot());
        setAuthLoading(false);
        return;
      }

      try {
        const displayName = user.displayName || user.email?.split('@')[0] || 'PWallet Member';
        let cloudData = await fetchUserSnapshot(user.uid, displayName);
        if (!cloudData) {
          cloudData = await provisionUserWalletWithSeed(user.uid, displayName, true);
        }
        setSnapshot(cloudData);
        setIsCloudSynced(true);
      } catch (err) {
        console.error('Failed to sync user wallet from Firestore:', err);
        setIsCloudSynced(false);
      } finally {
        setAuthLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const persistGuest = (next: WalletSnapshot) => {
    setSnapshot(next);
    if (!isCloudSynced) {
      saveGuestSnapshot(next);
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAccountOpen(false);
      showToast('Signed in to PWallet cloud sync.');
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast('Sign-in was canceled or unavailable.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setAccountOpen(false);
      showToast('Signed out. Viewing local sample wallet.');
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const handleResetGuest = () => {
    const fresh = resetGuestSnapshot();
    setSnapshot(fresh);
    showToast('Sample wallet restored.');
  };

  const handleAddFunds = async (amountEtb: number, channelName: string) => {
    const nowIso = new Date().toISOString();
    const newBalance = roundMoney(snapshot.wallet.balanceEtb + amountEtb);
    const tx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      ownerId: snapshot.wallet.ownerId,
      reference: generateReference('PW'),
      title: `Top-Up via ${channelName}`,
      counterparty: channelName,
      category: 'topup',
      direction: 'in',
      fundingSource: 'wallet',
      originalAmount: roundMoney(amountEtb),
      originalCurrency: 'ETB',
      amountEtb: roundMoney(amountEtb),
      feeEtb: 0,
      totalEtb: roundMoney(amountEtb),
      exchangeRate: 1,
      status: 'completed',
      note: 'Instant wallet deposit',
      createdAt: nowIso,
    };

    const next: WalletSnapshot = {
      ...snapshot,
      wallet: { ...snapshot.wallet, balanceEtb: newBalance, updatedAt: nowIso },
      transactions: [tx, ...snapshot.transactions],
    };

    if (isCloudSynced && firebaseUser) {
      await commitWalletBalanceAndTx(firebaseUser.uid, newBalance, tx);
    }
    persistGuest(next);
    setSelectedReceipt(tx);
  };

  const handlePay = async (input: PaymentInput) => {
    const validation = validatePaymentRequest(input, snapshot.wallet, snapshot.cards, ETB_PER_USD);
    if (!validation.ok) {
      throw new Error(validation.error || 'Payment rejected.');
    }

    const nowIso = new Date().toISOString();
    const isInternational = Boolean(input.isInternational || input.currency === 'USD');
    const quote = calculatePaymentQuote(
      input.amount,
      input.currency,
      input.fundingSource,
      isInternational,
      ETB_PER_USD
    );

    const txId = `tx-${Date.now()}`;
    const chosenCard =
      input.fundingSource === 'mastercard'
        ? snapshot.cards.find((c) => c.id === input.cardId) ?? snapshot.cards[0]
        : undefined;

    const tx: WalletTransaction = {
      id: txId,
      ownerId: snapshot.wallet.ownerId,
      reference: generateReference('PW'),
      title: input.title.trim(),
      counterparty: input.counterparty.trim(),
      category: input.category,
      direction: 'out',
      fundingSource: input.fundingSource,
      ...(chosenCard ? { cardId: chosenCard.id } : {}),
      originalAmount: quote.originalAmount,
      originalCurrency: quote.originalCurrency,
      amountEtb: quote.amountEtb,
      feeEtb: quote.feeEtb,
      totalEtb: quote.totalEtb,
      exchangeRate: quote.exchangeRate,
      status: 'completed',
      note: input.note?.trim() || '',
      createdAt: nowIso,
    };

    if (input.fundingSource === 'wallet') {
      const newBalance = roundMoney(snapshot.wallet.balanceEtb - quote.totalEtb);
      if (isCloudSynced && firebaseUser) {
        await commitWalletBalanceAndTx(firebaseUser.uid, newBalance, tx);
      }
      persistGuest({
        ...snapshot,
        wallet: { ...snapshot.wallet, balanceEtb: newBalance, updatedAt: nowIso },
        transactions: [tx, ...snapshot.transactions],
      });
    } else if (chosenCard) {
      const newCardBalance = roundMoney(chosenCard.balanceEtb - quote.totalEtb);
      const newSpent = roundMoney(chosenCard.monthlySpentEtb + quote.totalEtb);
      if (isCloudSynced && firebaseUser) {
        await commitCardSpendAndTx(firebaseUser.uid, chosenCard.id, newCardBalance, newSpent, tx);
      }
      persistGuest({
        ...snapshot,
        cards: snapshot.cards.map((c) =>
          c.id === chosenCard.id
            ? { ...c, balanceEtb: newCardBalance, monthlySpentEtb: newSpent, updatedAt: nowIso }
            : c
        ),
        transactions: [tx, ...snapshot.transactions],
      });
    }

    setSelectedReceipt(tx);
  };

  const handleSendMoney = async (input: TransferInput) => {
    const check = validateTransferRequest(
      input.recipientName,
      input.phoneOrAccount,
      input.provider,
      input.amountEtb,
      snapshot.wallet.balanceEtb
    );
    if (!check.ok) {
      throw new Error(check.error || 'Transfer rejected.');
    }

    const nowIso = new Date().toISOString();
    const feeEtb = calculateTransferFeeEtb(input.provider, input.amountEtb);
    const totalEtb = roundMoney(input.amountEtb + feeEtb);
    const newBalance = roundMoney(snapshot.wallet.balanceEtb - totalEtb);
    const normalizedDest =
      input.provider === 'PWallet' || input.provider === 'telebirr'
        ? normalizeEthiopianPhone(input.phoneOrAccount)
        : input.phoneOrAccount.trim();

    const tx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      ownerId: snapshot.wallet.ownerId,
      reference: generateReference('PW'),
      title: `Sent to ${input.recipientName.trim()}`,
      counterparty: `${input.provider} · ${normalizedDest}`,
      category: 'transfer',
      direction: 'out',
      fundingSource: 'wallet',
      originalAmount: roundMoney(input.amountEtb),
      originalCurrency: 'ETB',
      amountEtb: roundMoney(input.amountEtb),
      feeEtb,
      totalEtb,
      exchangeRate: 1,
      status: 'completed',
      note: input.note?.trim() || '',
      createdAt: nowIso,
    };

    const existingContact = snapshot.contacts.some(
      (c) => c.phoneOrAccount === normalizedDest && c.provider === input.provider
    );
    const newContact: SavedContact | undefined =
      input.saveContact && !existingContact
        ? {
            id: `ct-${Date.now()}`,
            ownerId: snapshot.wallet.ownerId,
            name: input.recipientName.trim(),
            phoneOrAccount: normalizedDest,
            provider: input.provider,
            createdAt: nowIso,
          }
        : undefined;

    if (isCloudSynced && firebaseUser) {
      await commitWalletBalanceAndTx(firebaseUser.uid, newBalance, tx, newContact);
    }

    persistGuest({
      ...snapshot,
      wallet: { ...snapshot.wallet, balanceEtb: newBalance, updatedAt: nowIso },
      transactions: [tx, ...snapshot.transactions],
      contacts: newContact ? [newContact, ...snapshot.contacts] : snapshot.contacts,
    });
    setSelectedReceipt(tx);
  };

  const handleDeleteContact = async (contactId: string) => {
    if (isCloudSynced && firebaseUser) {
      await deleteContactRemote(firebaseUser.uid, contactId);
    }
    persistGuest({
      ...snapshot,
      contacts: snapshot.contacts.filter((c) => c.id !== contactId),
    });
  };

  const handleToggleCardFreeze = async (cardId: string) => {
    const target = snapshot.cards.find((c) => c.id === cardId);
    if (!target) return;
    const nextStatus = target.status === 'active' ? 'frozen' : 'active';
    const nowIso = new Date().toISOString();
    if (isCloudSynced && firebaseUser) {
      await updateCardStatusRemote(firebaseUser.uid, cardId, nextStatus);
    }
    persistGuest({
      ...snapshot,
      cards: snapshot.cards.map((c) =>
        c.id === cardId ? { ...c, status: nextStatus, updatedAt: nowIso } : c
      ),
    });
    showToast(
      nextStatus === 'frozen'
        ? `${target.label} Mastercard frozen.`
        : `${target.label} Mastercard unfrozen.`
    );
  };

  const handleTopUpCard = async (cardId: string, amountEtb: number) => {
    const target = snapshot.cards.find((c) => c.id === cardId);
    if (!target) return;
    const check = validateCardTopUp(amountEtb, snapshot.wallet.balanceEtb, target);
    if (!check.ok) {
      throw new Error(check.error || 'Cannot top up card.');
    }
    const nowIso = new Date().toISOString();
    const newWalletBalance = roundMoney(snapshot.wallet.balanceEtb - amountEtb);
    const newCardBalance = roundMoney(target.balanceEtb + amountEtb);
    const tx: WalletTransaction = {
      id: `tx-${Date.now()}`,
      ownerId: snapshot.wallet.ownerId,
      reference: generateReference('MC'),
      title: `Funded ${target.label} Card`,
      counterparty: `Mastercard •••• ${target.last4}`,
      category: 'card-transfer',
      direction: 'out',
      fundingSource: 'wallet',
      cardId: target.id,
      originalAmount: roundMoney(amountEtb),
      originalCurrency: 'ETB',
      amountEtb: roundMoney(amountEtb),
      feeEtb: 0,
      totalEtb: roundMoney(amountEtb),
      exchangeRate: 1,
      status: 'completed',
      note: 'Transfer from PWallet to Mastercard Ethiopia',
      createdAt: nowIso,
    };

    if (isCloudSynced && firebaseUser) {
      await commitCardTopUpFromWallet(
        firebaseUser.uid,
        newWalletBalance,
        cardId,
        newCardBalance,
        tx
      );
    }

    persistGuest({
      ...snapshot,
      wallet: { ...snapshot.wallet, balanceEtb: newWalletBalance, updatedAt: nowIso },
      cards: snapshot.cards.map((c) =>
        c.id === cardId ? { ...c, balanceEtb: newCardBalance, updatedAt: nowIso } : c
      ),
      transactions: [tx, ...snapshot.transactions],
    });
  };

  const handleUpdateCardControls = async (
    cardId: string,
    patch: Pick<
      MastercardCard,
      'monthlyLimitEtb' | 'allowInternational' | 'allowOnline' | 'allowContactless' | 'allowAtm' | 'label'
    >
  ) => {
    const nowIso = new Date().toISOString();
    if (isCloudSynced && firebaseUser) {
      await updateCardControlsRemote(firebaseUser.uid, cardId, patch);
    }
    persistGuest({
      ...snapshot,
      cards: snapshot.cards.map((c) =>
        c.id === cardId ? { ...c, ...patch, updatedAt: nowIso } : c
      ),
    });
    showToast('Card settings updated.');
  };

  const handleCreateCard = async (label: string, variant: CardVariant) => {
    const id = `mc-${Date.now()}`;
    const meta = generateMaskedMastercard(id, variant);
    const nowIso = new Date().toISOString();
    const newCard: MastercardCard = {
      id,
      ownerId: snapshot.wallet.ownerId,
      label: label.slice(0, 48),
      holderName: snapshot.wallet.displayName.toUpperCase().slice(0, 64),
      brand: 'Mastercard',
      variant,
      maskedPan: meta.maskedPan,
      last4: meta.last4,
      expiry: meta.expiry,
      balanceEtb: 0,
      monthlyLimitEtb: 100000,
      monthlySpentEtb: 0,
      status: 'active',
      allowInternational: true,
      allowOnline: true,
      allowContactless: true,
      allowAtm: variant === 'physical-ethiopia',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (isCloudSynced && firebaseUser) {
      await createNewCardRemote(firebaseUser.uid, newCard);
    }

    persistGuest({
      ...snapshot,
      cards: [...snapshot.cards, newCard],
    });
    showToast(`Issued ${newCard.label} Mastercard (•••• ${newCard.last4}).`);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7F9]">
        <p className="font-display text-base font-semibold text-[#526071]">
          Loading PWallet...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7F9] text-[#0D1B2A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 bg-white border-r border-[#E2E7EE] flex-col sticky top-0 h-screen">
        <div className="px-6 h-16 flex items-center border-b border-[#EFF2F6]">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-xl font-extrabold tracking-tight text-[#0D1B2A] whitespace-nowrap cursor-pointer"
          >
            PWallet
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'pay') {
                    setSelectedPayItemId(null);
                    setPreferCardInPay(false);
                  }
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#EBF3FC] text-[#0066CC]'
                    : 'text-[#526071] hover:bg-[#F5F7F9] hover:text-[#0D1B2A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EFF2F6]">
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className="w-full p-2.5 rounded-xl flex items-center gap-3 hover:bg-[#F5F7F9] transition-colors text-left cursor-pointer"
          >
            <img
              src={CARD_IMAGES.avatar}
              alt={snapshot.wallet.displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-[#E2E7EE] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#0D1B2A] truncate">
                {snapshot.wallet.displayName}
              </p>
              <p className="text-[11px] text-[#526071] truncate">
                {isCloudSynced ? 'Synced Account' : 'Sign in to sync'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Compact 52px on mobile, 64px on desktop) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E7EE] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="lg:hidden font-display text-lg font-extrabold tracking-tight text-[#0D1B2A] whitespace-nowrap cursor-pointer"
            >
              PWallet
            </button>
            <h1 className="hidden lg:block font-display text-lg font-bold text-[#0D1B2A] whitespace-nowrap truncate">
              {PAGE_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTopUpOpen(true)}
              className="h-9 lg:h-10 px-3.5 lg:px-4 rounded-xl bg-[#0066CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0052A3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Funds
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label="Open account settings"
              className="lg:hidden w-9 h-9 rounded-full overflow-hidden border border-[#E2E7EE] shrink-0 cursor-pointer"
            >
              <img
                src={CARD_IMAGES.avatar}
                alt={snapshot.wallet.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8 pb-24 lg:pb-10">
          {activeTab === 'overview' && (
            <OverviewView
              wallet={snapshot.wallet}
              cards={snapshot.cards}
              transactions={snapshot.transactions}
              contacts={snapshot.contacts}
              onNavigate={setActiveTab}
              onOpenTopUp={() => setTopUpOpen(true)}
              onOpenQr={() => setQrOpen(true)}
              onSelectPayItem={(itemId) => {
                setSelectedPayItemId(itemId);
                setPreferCardInPay(false);
                setActiveTab('pay');
              }}
              onSelectContact={(ct) => {
                setSelectedSendContact(ct);
                setActiveTab('send');
              }}
              onSelectTransaction={setSelectedReceipt}
              onToggleCardFreeze={handleToggleCardFreeze}
            />
          )}

          {activeTab === 'pay' && (
            <PayAnythingView
              wallet={snapshot.wallet}
              cards={snapshot.cards}
              initialItemId={selectedPayItemId}
              preferCard={preferCardInPay}
              onPay={handlePay}
            />
          )}

          {activeTab === 'card' && (
            <CardHubView
              wallet={snapshot.wallet}
              cards={snapshot.cards}
              transactions={snapshot.transactions}
              onToggleFreeze={handleToggleCardFreeze}
              onTopUpCard={handleTopUpCard}
              onUpdateControls={handleUpdateCardControls}
              onCreateCard={handleCreateCard}
              onSelectTransaction={setSelectedReceipt}
              onGoPayWithCard={() => {
                setPreferCardInPay(true);
                setSelectedPayItemId('netflix');
                setActiveTab('pay');
              }}
            />
          )}

          {activeTab === 'send' && (
            <SendMoneyView
              wallet={snapshot.wallet}
              contacts={snapshot.contacts}
              initialContact={selectedSendContact}
              onSend={handleSendMoney}
              onDeleteContact={handleDeleteContact}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityView
              transactions={snapshot.transactions}
              onSelectTransaction={setSelectedReceipt}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (64px height; combined mobile sticky = 52 + 64 = 116px / 844px = 13.7%) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E2E7EE] grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id !== 'pay') {
                  setSelectedPayItemId(null);
                  setPreferCardInPay(false);
                }
              }}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#0066CC]' : 'text-[#526071]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <ReceiptDrawer
        transaction={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
      <TopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        onSubmit={handleAddFunds}
      />
      <QrPayModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        cards={snapshot.cards}
        walletBalanceEtb={snapshot.wallet.balanceEtb}
        onPay={handlePay}
      />
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        wallet={snapshot.wallet}
        isCloudSynced={isCloudSynced}
        userEmail={firebaseUser?.email ?? null}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onResetGuest={handleResetGuest}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PWalletApp />
    </ErrorBoundary>
  );
}
