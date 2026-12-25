import { Check, Copy, Send, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { TRANSFER_PROVIDERS } from '../data/ethiopiaCatalog';
import type {
  SavedContact,
  TransferInput,
  TransferProvider,
  WalletAccount,
} from '../types/wallet';
import {
  calculateTransferFeeEtb,
  formatMoney,
  validateTransferRequest,
} from '../utils/walletLogic';

interface SendMoneyViewProps {
  wallet: WalletAccount;
  contacts: SavedContact[];
  initialContact?: SavedContact | null;
  onSend: (input: TransferInput) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
}

export function SendMoneyView({
  wallet,
  contacts,
  initialContact,
  onSend,
  onDeleteContact,
}: SendMoneyViewProps) {
  const [mode, setMode] = useState<'send' | 'request'>('send');
  const [provider, setProvider] = useState<TransferProvider>('telebirr');
  const [recipientName, setRecipientName] = useState('');
  const [phoneOrAccount, setPhoneOrAccount] = useState('');
  const [amountInput, setAmountInput] = useState('1500');
  const [note, setNote] = useState('');
  const [saveContact, setSaveContact] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [requestAmount, setRequestAmount] = useState('1000');
  const [requestNote, setRequestNote] = useState('Lunch split in Bole');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (initialContact) {
      setMode('send');
      setProvider(initialContact.provider);
      setRecipientName(initialContact.name);
      setPhoneOrAccount(initialContact.phoneOrAccount);
      setSaveContact(false);
    }
  }, [initialContact]);

  const activeProviderMeta =
    TRANSFER_PROVIDERS.find((p) => p.id === provider) ?? TRANSFER_PROVIDERS[0];
  const numericAmount = Number(amountInput) || 0;
  const feeEtb = calculateTransferFeeEtb(provider, numericAmount);
  const totalEtb = numericAmount + feeEtb;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateTransferRequest(
      recipientName,
      phoneOrAccount,
      provider,
      numericAmount,
      wallet.balanceEtb
    );
    if (!validation.ok) {
      setError(validation.error ?? 'Check recipient details.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSend({
        recipientName: recipientName.trim(),
        phoneOrAccount: phoneOrAccount.trim(),
        provider,
        amountEtb: numericAmount,
        note: note.trim(),
        saveContact,
      });
      setAmountInput('1000');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send money.');
    } finally {
      setSubmitting(false);
    }
  };

  const requestLink = `https://pwallet.et/pay/${encodeURIComponent(
    wallet.phoneNumber
  )}?amount=${encodeURIComponent(requestAmount || '0')}&note=${encodeURIComponent(
    requestNote || ''
  )}`;

  const handleCopyRequestLink = async () => {
    try {
      await navigator.clipboard.writeText(requestLink);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex p-1 bg-white border border-[#E2E7EE] rounded-xl" role="tablist">
        <button
          role="tab"
          type="button"
          aria-selected={mode === 'send'}
          onClick={() => setMode('send')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'send' ? 'bg-[#0D1B2A] text-white' : 'text-[#526071] hover:text-[#0D1B2A]'
          }`}
        >
          Send Money
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={mode === 'request'}
          onClick={() => setMode('request')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'request' ? 'bg-[#0D1B2A] text-white' : 'text-[#526071] hover:text-[#0D1B2A]'
          }`}
        >
          Request Money
        </button>
      </div>

      {mode === 'send' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1B2A]">
                Send to Wallet or Ethiopian Bank
              </h2>
              <p className="text-xs text-[#526071] mt-0.5 tabular-nums">
                Available balance: {formatMoney(wallet.balanceEtb, 'ETB')}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-[#526071] mb-2">Choose Destination</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TRANSFER_PROVIDERS.map((p) => {
                  const active = p.id === provider;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setProvider(p.id);
                        setError('');
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0066CC] bg-[#EBF3FC]/60'
                          : 'border-[#E2E7EE] hover:bg-[#F5F7F9]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#0D1B2A] truncate">{p.id}</p>
                      <p className="text-[11px] text-[#526071] mt-0.5">{p.feeLabel}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="send-recipient-name" className="block text-xs font-medium text-[#526071] mb-1.5">
                  Recipient Full Name
                </label>
                <input
                  id="send-recipient-name"
                  type="text"
                  maxLength={64}
                  value={recipientName}
                  onChange={(e) => {
                    setRecipientName(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. Abebe Kebede"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
                />
              </div>
              <div>
                <label htmlFor="send-account" className="block text-xs font-medium text-[#526071] mb-1.5">
                  {activeProviderMeta.kind === 'wallet'
                    ? 'Ethiopian Mobile Number'
                    : `${activeProviderMeta.id} Account Number`}
                </label>
                <input
                  id="send-account"
                  type="text"
                  maxLength={40}
                  value={phoneOrAccount}
                  onChange={(e) => {
                    setPhoneOrAccount(e.target.value);
                    setError('');
                  }}
                  placeholder={activeProviderMeta.placeholder}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] font-mono text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="send-amount" className="block text-xs font-medium text-[#526071] mb-1.5">
                Amount (ETB)
              </label>
              <input
                id="send-amount"
                type="number"
                min="1"
                step="0.01"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError('');
                }}
                className="w-full h-12 px-4 rounded-xl border border-[#E2E7EE] font-mono text-lg font-semibold text-[#0D1B2A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {[250, 500, 1000, 2500, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums cursor-pointer ${
                      Number(amountInput) === amt
                        ? 'bg-[#0D1B2A] text-white'
                        : 'bg-[#F5F7F9] text-[#0D1B2A] hover:bg-[#E8EDF3]'
                    }`}
                  >
                    {amt.toLocaleString()} ETB
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="send-note" className="block text-xs font-medium text-[#526071] mb-1.5">
                Reason / Note (Optional)
              </label>
              <input
                id="send-note"
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Rent, family support, invoice..."
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm text-[#0D1B2A] focus:outline-none focus:ring-2 focus:ring-[#0066CC]/30 focus:border-[#0066CC]"
              />
            </div>

            <label className="inline-flex items-center gap-2.5 text-xs text-[#526071] cursor-pointer">
              <input
                type="checkbox"
                checked={saveContact}
                onChange={(e) => setSaveContact(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0066CC]"
              />
              Save beneficiary for quick transfers
            </label>

            <div className="p-4 rounded-xl bg-[#F5F7F9] flex items-center justify-between text-sm">
              <div>
                <p className="text-xs text-[#526071]">
                  Fee: {feeEtb === 0 ? 'Free' : formatMoney(feeEtb, 'ETB')}
                </p>
                <p className="font-semibold text-[#0D1B2A] mt-0.5 tabular-nums">
                  Total Debit: {formatMoney(totalEtb, 'ETB')}
                </p>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-6 rounded-xl bg-[#0066CC] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0052A3] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Send Now'}
              </button>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C] bg-[#FDECEC] px-3.5 py-2.5 rounded-lg">
                {error}
              </p>
            )}
          </form>

          {/* Right: Saved Beneficiaries */}
          <aside className="lg:col-span-5 bg-white border border-[#E2E7EE] rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-[#0D1B2A] mb-3">
              Saved Beneficiaries
            </h3>
            {contacts.length === 0 ? (
              <p className="text-xs text-[#526071] py-6 text-center">
                Beneficiaries you save during transfers appear here for 1-tap payments.
              </p>
            ) : (
              <div className="divide-y divide-[#EFF2F6]">
                {contacts.map((ct) => (
                  <div
                    key={ct.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setProvider(ct.provider);
                        setRecipientName(ct.name);
                        setPhoneOrAccount(ct.phoneOrAccount);
                        setSaveContact(false);
                        setError('');
                      }}
                      className="flex-1 min-w-0 text-left hover:text-[#0066CC] transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-medium text-[#0D1B2A] truncate">{ct.name}</p>
                      <p className="text-xs text-[#526071] font-mono truncate">
                        {ct.provider} · {ct.phoneOrAccount}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${ct.name}`}
                      onClick={() => void onDeleteContact(ct.id)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] hover:bg-[#FDECEC] hover:text-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="max-w-lg bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0D1B2A]">
              Request Money Link
            </h2>
            <p className="text-xs text-[#526071] mt-0.5">
              Share your PWallet link so anyone can pay you in ETB instantly.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="req-amount" className="block text-xs font-medium text-[#526071] mb-1.5">
                Requested Amount (ETB)
              </label>
              <input
                id="req-amount"
                type="number"
                min="1"
                value={requestAmount}
                onChange={(e) => setRequestAmount(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] font-mono text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="req-note" className="block text-xs font-medium text-[#526071] mb-1.5">
                Reason
              </label>
              <input
                id="req-note"
                type="text"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E7EE] text-sm"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7F9] border border-[#E2E7EE] space-y-3">
            <p className="text-xs text-[#526071] font-mono break-all">{requestLink}</p>
            <button
              type="button"
              onClick={() => void handleCopyRequestLink()}
              className="h-10 px-4 rounded-xl bg-[#0066CC] text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#0052A3] cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'Link Copied' : 'Copy Payment Link'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
