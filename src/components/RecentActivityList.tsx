import { Plus } from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { QuickEntryPreset } from '../types/bookkeeping';
import { RecentActivity } from '../utils/analytics';
import { formatDateID, formatRp } from '../utils/format';
import { KIND_LABELS } from '../data/categories';

interface RecentActivityListProps {
  entries: RecentActivity[];
  onStartRecord: (preset: QuickEntryPreset) => void;
}

export function RecentActivityList({ entries, onStartRecord }: RecentActivityListProps) {
  const { state } = useBookkeeping();
  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';

  return entries.length === 0 ? (
      <div className="py-8 text-center">
        <p className="text-sm text-ink-muted">Belum ada catatan.</p>
        <button
          type="button"
          onClick={() => onStartRecord({ kind: 'masuk' })}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          Mulai Mencatat
        </button>
      </div>
    ) : (
      <ul className="divide-y divide-line">
        {entries.map((entry) => {
          if (entry.source === 'emas') {
            const row = entry.row;
            return (
              <li key={row.id} className="flex items-start justify-between gap-4 py-3 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{row.detail}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {formatDateID(row.date)} · {row.label} · {accountName(row.accountId)}
                  </p>
                </div>
                <p className={`num-tabular shrink-0 text-sm font-semibold ${row.amount > 0 ? 'text-positive' : 'text-ink'}`}>
                  {row.amount > 0 ? '+' : '-'}
                  {formatRp(Math.abs(row.amount))}
                </p>
              </li>
            );
          }
          const tx = entry.tx;
          const isPositive = tx.kind === 'masuk' || tx.kind === 'modal';
          const isNeutral = tx.kind === 'transfer';
          return (
            <li
              key={tx.id}
              className="flex items-start justify-between gap-4 py-3 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {tx.counterparty || tx.subcategory || tx.category}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {formatDateID(tx.date)} ·{' '}
                  {tx.subcategory ? tx.subcategory : KIND_LABELS[tx.kind]} ·{' '}
                  {accountName(tx.accountId)}
                </p>
              </div>
              <p
                className={`num-tabular shrink-0 text-sm font-semibold ${
                  isNeutral
                    ? 'text-ink-muted'
                    : isPositive
                      ? 'text-positive'
                      : 'text-ink'
                }`}
              >
                {isNeutral ? '' : isPositive ? '+' : '-'}
                {formatRp(tx.amount)}
              </p>
            </li>
          );
        })}
      </ul>
    );
}
