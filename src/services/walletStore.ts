import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createSeedSnapshot } from '../data/ethiopiaCatalog';
import type {
  CardStatus,
  MastercardCard,
  SavedContact,
  WalletAccount,
  WalletSnapshot,
  WalletTransaction,
} from '../types/wallet';

const GUEST_STORAGE_KEY = 'pwallet_ethiopia_guest_v1';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export function loadGuestSnapshot(): WalletSnapshot {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WalletSnapshot;
      if (parsed?.wallet && Array.isArray(parsed.cards) && Array.isArray(parsed.transactions)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seeded state when localStorage is unavailable or malformed
  }
  const seed = createSeedSnapshot('guest-local');
  saveGuestSnapshot(seed);
  return seed;
}

export function saveGuestSnapshot(snapshot: WalletSnapshot): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in preview mode
  }
}

export function resetGuestSnapshot(): WalletSnapshot {
  const seed = createSeedSnapshot('guest-local');
  saveGuestSnapshot(seed);
  return seed;
}

export async function fetchUserSnapshot(
  uid: string,
  displayName: string
): Promise<WalletSnapshot | null> {
  const walletPath = `users/${uid}/wallet/main`;
  try {
    const walletRef = doc(db, 'users', uid, 'wallet', 'main');
    const walletSnap = await getDoc(walletRef);
    if (!walletSnap.exists()) {
      return null;
    }

    const walletRaw = walletSnap.data();
    const wallet: WalletAccount = {
      ownerId: String(walletRaw.ownerId),
      displayName: String(walletRaw.displayName || displayName),
      phoneNumber: String(walletRaw.phoneNumber || '+251911000000'),
      balanceEtb: Number(walletRaw.balanceEtb ?? 0),
      currency: 'ETB',
      kycTier: walletRaw.kycTier === 'Verified' ? 'Verified' : 'Standard',
      createdAt: timestampToIso(walletRaw.createdAt),
      updatedAt: timestampToIso(walletRaw.updatedAt),
    };

    const cardsRef = collection(db, 'users', uid, 'cards');
    const cardsQuery = query(cardsRef, where('ownerId', '==', uid), limit(10));
    const cardsSnap = await getDocs(cardsQuery);
    const cards: MastercardCard[] = cardsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId),
        label: String(data.label),
        holderName: String(data.holderName),
        brand: 'Mastercard',
        variant: data.variant === 'physical-ethiopia' ? 'physical-ethiopia' : 'virtual-global',
        maskedPan: String(data.maskedPan),
        last4: String(data.last4),
        expiry: String(data.expiry),
        balanceEtb: Number(data.balanceEtb ?? 0),
        monthlyLimitEtb: Number(data.monthlyLimitEtb ?? 100000),
        monthlySpentEtb: Number(data.monthlySpentEtb ?? 0),
        status: data.status === 'frozen' ? 'frozen' : 'active',
        allowInternational: Boolean(data.allowInternational),
        allowOnline: Boolean(data.allowOnline),
        allowContactless: Boolean(data.allowContactless),
        allowAtm: Boolean(data.allowAtm),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });

    const txRef = collection(db, 'users', uid, 'transactions');
    const txQuery = query(
      txRef,
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const txSnap = await getDocs(txQuery);
    const transactions: WalletTransaction[] = txSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId),
        reference: String(data.reference),
        title: String(data.title),
        counterparty: String(data.counterparty),
        category: data.category,
        direction: data.direction === 'in' ? 'in' : 'out',
        fundingSource: data.fundingSource === 'mastercard' ? 'mastercard' : 'wallet',
        ...(data.cardId ? { cardId: String(data.cardId) } : {}),
        originalAmount: Number(data.originalAmount ?? 0),
        originalCurrency: data.originalCurrency === 'USD' ? 'USD' : 'ETB',
        amountEtb: Number(data.amountEtb ?? 0),
        feeEtb: Number(data.feeEtb ?? 0),
        totalEtb: Number(data.totalEtb ?? 0),
        exchangeRate: Number(data.exchangeRate ?? 1),
        status: data.status,
        note: String(data.note ?? ''),
        createdAt: timestampToIso(data.createdAt),
      };
    });

    const ctRef = collection(db, 'users', uid, 'contacts');
    const ctQuery = query(ctRef, where('ownerId', '==', uid), limit(30));
    const ctSnap = await getDocs(ctQuery);
    const contacts: SavedContact[] = ctSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId),
        name: String(data.name),
        phoneOrAccount: String(data.phoneOrAccount),
        provider: data.provider,
        createdAt: timestampToIso(data.createdAt),
      };
    });

    return { wallet, cards, transactions, contacts };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, walletPath);
  }
}

export async function provisionUserWalletWithSeed(
  uid: string,
  displayName: string,
  withSampleData: boolean
): Promise<WalletSnapshot> {
  const safeName = (displayName || 'PWallet Member').trim().slice(0, 80);
  const seed = createSeedSnapshot(uid, safeName, '+251911248910');
  const batch = writeBatch(db);

  const walletRef = doc(db, 'users', uid, 'wallet', 'main');
  batch.set(walletRef, {
    ownerId: uid,
    displayName: safeName,
    phoneNumber: '+251911248910',
    balanceEtb: withSampleData ? seed.wallet.balanceEtb : 0,
    currency: 'ETB',
    kycTier: 'Verified',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const cardsToWrite = withSampleData ? seed.cards : [seed.cards[0]];
  for (const card of cardsToWrite) {
    const cardRef = doc(db, 'users', uid, 'cards', card.id);
    batch.set(cardRef, {
      id: card.id,
      ownerId: uid,
      label: card.label.slice(0, 48),
      holderName: safeName.toUpperCase().slice(0, 64),
      brand: 'Mastercard',
      variant: card.variant,
      maskedPan: card.maskedPan,
      last4: card.last4,
      expiry: card.expiry,
      balanceEtb: withSampleData ? card.balanceEtb : 0,
      monthlyLimitEtb: card.monthlyLimitEtb,
      monthlySpentEtb: withSampleData ? card.monthlySpentEtb : 0,
      status: 'active',
      allowInternational: card.allowInternational,
      allowOnline: card.allowOnline,
      allowContactless: card.allowContactless,
      allowAtm: card.allowAtm,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (withSampleData) {
    for (const tx of seed.transactions.slice(0, 5)) {
      const txRef = doc(db, 'users', uid, 'transactions', tx.id);
      batch.set(txRef, {
        ...buildTxPayload(tx, uid),
        createdAt: serverTimestamp(),
      });
    }
    for (const contact of seed.contacts.slice(0, 3)) {
      const ctRef = doc(db, 'users', uid, 'contacts', contact.id);
      batch.set(ctRef, {
        id: contact.id,
        ownerId: uid,
        name: contact.name.slice(0, 64),
        phoneOrAccount: contact.phoneOrAccount.slice(0, 40),
        provider: contact.provider,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wallet/main`);
  }

  const fetched = await fetchUserSnapshot(uid, safeName);
  return fetched ?? seed;
}

function buildTxPayload(tx: WalletTransaction, uid: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: tx.id,
    ownerId: uid,
    reference: tx.reference.slice(0, 32),
    title: tx.title.slice(0, 80),
    counterparty: tx.counterparty.slice(0, 80),
    category: tx.category,
    direction: tx.direction,
    fundingSource: tx.fundingSource,
    originalAmount: tx.originalAmount,
    originalCurrency: tx.originalCurrency,
    amountEtb: tx.amountEtb,
    feeEtb: tx.feeEtb,
    totalEtb: tx.totalEtb,
    exchangeRate: tx.exchangeRate,
    status: tx.status,
    note: tx.note.slice(0, 140),
  };
  if (tx.cardId) {
    payload.cardId = tx.cardId;
  }
  return payload;
}

export async function commitWalletBalanceAndTx(
  uid: string,
  newWalletBalanceEtb: number,
  tx: WalletTransaction,
  newContact?: SavedContact
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'wallet', 'main'), {
    balanceEtb: newWalletBalanceEtb,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'transactions', tx.id), {
    ...buildTxPayload(tx, uid),
    createdAt: serverTimestamp(),
  });
  if (newContact) {
    batch.set(doc(db, 'users', uid, 'contacts', newContact.id), {
      id: newContact.id,
      ownerId: uid,
      name: newContact.name.slice(0, 64),
      phoneOrAccount: newContact.phoneOrAccount.slice(0, 40),
      provider: newContact.provider,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${tx.id}`);
  }
}

export async function commitCardSpendAndTx(
  uid: string,
  cardId: string,
  newCardBalanceEtb: number,
  newMonthlySpentEtb: number,
  tx: WalletTransaction
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'cards', cardId), {
    balanceEtb: newCardBalanceEtb,
    monthlySpentEtb: newMonthlySpentEtb,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'transactions', tx.id), {
    ...buildTxPayload(tx, uid),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/cards/${cardId}`);
  }
}

export async function commitCardTopUpFromWallet(
  uid: string,
  newWalletBalanceEtb: number,
  cardId: string,
  newCardBalanceEtb: number,
  tx: WalletTransaction
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'wallet', 'main'), {
    balanceEtb: newWalletBalanceEtb,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid, 'cards', cardId), {
    balanceEtb: newCardBalanceEtb,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'transactions', tx.id), {
    ...buildTxPayload(tx, uid),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/cards/${cardId}`);
  }
}

export async function updateCardStatusRemote(
  uid: string,
  cardId: string,
  status: CardStatus
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', uid, 'cards', cardId),
      { status, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/cards/${cardId}`);
  }
}

export async function updateCardControlsRemote(
  uid: string,
  cardId: string,
  controls: Pick<
    MastercardCard,
    'monthlyLimitEtb' | 'allowInternational' | 'allowOnline' | 'allowContactless' | 'allowAtm' | 'label'
  >
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', uid, 'cards', cardId),
      {
        monthlyLimitEtb: controls.monthlyLimitEtb,
        allowInternational: controls.allowInternational,
        allowOnline: controls.allowOnline,
        allowContactless: controls.allowContactless,
        allowAtm: controls.allowAtm,
        label: controls.label.slice(0, 48),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/cards/${cardId}`);
  }
}

export async function createNewCardRemote(uid: string, card: MastercardCard): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'cards', card.id), {
      ...card,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/cards/${card.id}`);
  }
}

export async function deleteContactRemote(uid: string, contactId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/contacts/${contactId}`);
  }
}
