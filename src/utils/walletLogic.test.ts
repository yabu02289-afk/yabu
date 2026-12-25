import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePaymentQuote,
  calculateTransferFeeEtb,
  computeLuhnCheckDigit,
  computeSpendingBreakdown,
  convertCurrency,
  deriveDisplayCardDetails,
  filterTransactions,
  isValidAccountOrPhone,
  isValidEthiopianPhone,
  normalizeEthiopianPhone,
  validateCardTopUp,
  validatePaymentRequest,
  validateTransferRequest,
} from './walletLogic';
import { createSeedSnapshot, ETB_PER_USD } from '../data/ethiopiaCatalog';

test('converts ETB and USD accurately using configured FX rate', () => {
  assert.equal(convertCurrency(10, 'USD', 'ETB', 128.5), 1285);
  assert.equal(convertCurrency(1285, 'ETB', 'USD', 128.5), 10);
  assert.equal(convertCurrency(500, 'ETB', 'ETB', 128.5), 500);
});

test('calculates transfer fees free for PWallet/telebirr and tiered for banks', () => {
  assert.equal(calculateTransferFeeEtb('PWallet', 1500), 0);
  assert.equal(calculateTransferFeeEtb('telebirr', 5000), 0);
  assert.equal(calculateTransferFeeEtb('CBE', 500), 5);
  assert.equal(calculateTransferFeeEtb('CBE', 10000), 25);
  assert.equal(calculateTransferFeeEtb('Dashen Bank', 100000), 45);
});

test('calculates USD Mastercard FX fee transparently', () => {
  const quote = calculatePaymentQuote(10, 'USD', 'mastercard', true, 128.5);
  assert.equal(quote.amountEtb, 1285);
  assert.equal(quote.feeEtb, 19.28);
  assert.equal(quote.totalEtb, 1304.28);
  assert.equal(quote.exchangeRate, 128.5);

  const localQuote = calculatePaymentQuote(500, 'ETB', 'wallet', false, ETB_PER_USD);
  assert.equal(localQuote.feeEtb, 0);
  assert.equal(localQuote.totalEtb, 500);
});

test('validates and normalizes Ethiopian mobile numbers', () => {
  assert.equal(normalizeEthiopianPhone('0911 234 567'), '+251911234567');
  assert.equal(normalizeEthiopianPhone('0712-880-123'), '+251712880123');
  assert.equal(isValidEthiopianPhone('0911234567'), true);
  assert.equal(isValidEthiopianPhone('+251712880123'), true);
  assert.equal(isValidEthiopianPhone('12345'), false);
  assert.equal(isValidAccountOrPhone('CBE', '1000123456789'), true);
  assert.equal(isValidAccountOrPhone('CBE', '123'), false);
});

test('blocks payments on frozen card, disabled international toggle, and insufficient funds', () => {
  const seed = createSeedSnapshot('u1');
  const frozenCard = { ...seed.cards[0], status: 'frozen' as const };
  const frozenResult = validatePaymentRequest(
    {
      title: 'Netflix',
      counterparty: 'user@mail.com',
      category: 'global-card',
      amount: 15.49,
      currency: 'USD',
      fundingSource: 'mastercard',
      cardId: frozenCard.id,
      isInternational: true,
    },
    seed.wallet,
    [frozenCard]
  );
  assert.equal(frozenResult.ok, false);
  assert.match(frozenResult.error ?? '', /frozen/i);

  const noIntlCard = { ...seed.cards[0], allowInternational: false };
  const noIntlResult = validatePaymentRequest(
    {
      title: 'AWS',
      counterparty: 'acct-1',
      category: 'global-card',
      amount: 25,
      currency: 'USD',
      fundingSource: 'mastercard',
      cardId: noIntlCard.id,
      isInternational: true,
    },
    seed.wallet,
    [noIntlCard]
  );
  assert.equal(noIntlResult.ok, false);
  assert.match(noIntlResult.error ?? '', /international/i);

  const usdFromWallet = validatePaymentRequest(
    {
      title: 'Spotify',
      counterparty: 'user@mail.com',
      category: 'global-card',
      amount: 9.99,
      currency: 'USD',
      fundingSource: 'wallet',
    },
    seed.wallet,
    seed.cards
  );
  assert.equal(usdFromWallet.ok, false);

  const validLocal = validatePaymentRequest(
    {
      title: 'EEU Electric',
      counterparty: '1004582910',
      category: 'bill',
      amount: 500,
      currency: 'ETB',
      fundingSource: 'wallet',
    },
    seed.wallet,
    seed.cards
  );
  assert.equal(validLocal.ok, true);
});

test('validates transfers and card top-ups', () => {
  assert.equal(validateTransferRequest('Selam', '0912334890', 'telebirr', 500, 1000).ok, true);
  assert.equal(validateTransferRequest('Selam', '0912334890', 'telebirr', 1500, 1000).ok, false);
  assert.equal(validateTransferRequest('', '0912334890', 'telebirr', 500, 1000).ok, false);

  const seed = createSeedSnapshot('u1');
  assert.equal(validateCardTopUp(20, 1000, seed.cards[0]).ok, false);
  assert.equal(validateCardTopUp(500, 1000, seed.cards[0]).ok, true);
});

test('generates Luhn-valid display Mastercard numbers matching exact last4', () => {
  const seed = createSeedSnapshot('u1');
  for (const card of seed.cards) {
    const details = deriveDisplayCardDetails(card);
    const digits = details.fullPan.replace(/\s/g, '');
    assert.equal(digits.length, 16);
    assert.equal(digits.slice(-4), card.last4);
    const expectedCheck = computeLuhnCheckDigit(digits.slice(0, 15));
    assert.equal(Number(digits[15]), expectedCheck);
    assert.match(details.cvv, /^\d{3}$/);
  }
});

test('filters transactions and computes spending totals accurately', () => {
  const seed = createSeedSnapshot('u1');
  const mastercardOnly = filterTransactions(seed.transactions, 'mastercard', '');
  assert.ok(mastercardOnly.length > 0);
  assert.ok(mastercardOnly.every((tx) => tx.fundingSource === 'mastercard' || tx.category === 'card-transfer'));

  const netflixSearch = filterTransactions(seed.transactions, 'all', 'netflix');
  assert.equal(netflixSearch.length, 1);

  const breakdown = computeSpendingBreakdown(seed.transactions);
  assert.ok(breakdown.totalInEtb > 0);
  assert.ok(breakdown.totalOutEtb > 0);
  assert.ok(breakdown.categories.length > 0);
});
