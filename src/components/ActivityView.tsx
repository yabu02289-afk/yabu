import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Download,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import type { WalletTransaction } from '../types/wallet';
import {
  type ActivityFilter,
  filterTransactions,
  formatFullTimestamp,
  formatMoney,
} from '../utils/walletLogic';

interface ActivityViewProps {
  transactions: WalletTransaction[];
  onSelectTransaction: (tx: WalletTransaction) => void;
}

const FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'in', label: 'Money In' },
  { id: 'out', label: 'Money Out' },
  { id: 'bills', label: 'Bills & Local' },
  { id: 'mastercard', label: 'Mastercard' },
];

export function ActivityView({
  transactions,
  onSelectTransaction,
}: ActivityViewProps) {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [search, setSearch] = useState('');

  const filtered = filterTransactions(transactions, filter, search);

  const exportCsv = () => {
    const header = [
      'Reference',
      'Date',
      'Title',
      'Counterparty',
      'Source',
      'Direction',
      'Original Amount',
      'Currency',
      'Fee ETB',
      'Total ETB',
      'Status',
    ];
    const rows = filtered.map((tx) => [
      tx.reference,
      tx.createdAt,
      `"${tx.title.replace(/"/g, '""')}"`,
      `"${tx.counterparty.replace(/"/g, '""')}"`,
      tx.fundingSource,
      tx.direction,
      tx.originalAmount,
      tx.originalCurrency,
      tx.feeEtb,
      tx.totalEtb,
      tx.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pwallet-ethiopia-statement.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#526071] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search transactions"
              placeholder="Search by merchant, name, or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F5F7F9] border border-transparent text-sm text-[#0D1B2A] focus:bg-white focus:border-[#0066CC] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="h-11 px-4 rounded-xl border border-[#E2E7EE] text-xs font-semibold text-[#0D1B2A] inline-flex items-center justify-center gap-2 hover:bg-[#F5F7F9] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter transactions">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              type="button"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === f.id
                  ? 'bg-[#0D1B2A] text-white'
                  : 'bg-[#F5F7F9] text-[#526071] hover:text-[#0D1B2A]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <section className="bg-white border border-[#E2E7EE] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="font-display text-base font-bold text-[#0D1B2A]">
              No matching transactions
            </p>
            <p className="text-xs text-[#526071] mt-1 mb-4">
              Try clearing your search or choosing another filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
              className="h-10 px-4 rounded-xl bg-[#0066CC] text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EFF2F6]">
            {filtered.map((tx) => {
              const isIn = tx.direction === 'in';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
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
                      <p className="text-sm font-medium text-[#0D1B2A] truncate">{tx.title}</p>
                      <p className="text-xs text-[#526071] truncate mt-0.5">
                        {tx.counterparty} ·{' '}
                        <span className="font-mono">{tx.reference}</span>
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {tx.fundingSource === 'mastercard' ? 'Mastercard Ethiopia' : 'PWallet ETB'} ·{' '}
                        {formatFullTimestamp(tx.createdAt)}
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
                      {formatMoney(tx.totalEtb, 'ETB')}
                    </p>
                    {tx.originalCurrency === 'USD' && (
                      <p className="font-mono text-[11px] text-[#526071] tabular-nums">
                        {formatMoney(tx.originalAmount, 'USD')}
                      </p>
                    )}
                    <p className="text-[11px] text-[#526071] mt-0.5 capitalize">{tx.status}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
