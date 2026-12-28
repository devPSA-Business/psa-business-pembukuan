import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { AppSubTab, QuickEntryPreset, ViewTab } from '../types/bookkeeping';
import { formatDateID, formatRp } from '../utils/format';
import { TransactionEntryForm } from './transactions/TransactionEntryForm';

interface RecordViewProps {
  preset?: QuickEntryPreset | null;
  onClearPreset: () => void;
  onNavigate: (tab: ViewTab, subTab?: AppSubTab) => void;
  onOpenSettings: () => void;
  keyboardOpen?: boolean;
}

export function RecordView({ preset, onClearPreset, onNavigate, onOpenSettings, keyboardOpen = false }: RecordViewProps) {
  const { state } = useBookkeeping();

  const recentEntries = useMemo(
    () =>
      [...state.transactions]
        .filter((t) => !t.voided)
        .sort((a, b) =>
          a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
        )
        .slice(0, 5),
    [state.transactions]
  );

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="space-y-5 rounded-xl border border-line bg-white p-5 sm:p-6 lg:col-span-8">
        {state.usingSampleData && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-warning-line bg-warning-soft px-3 text-xs font-medium text-warning-ink">
            <span className="whitespace-nowrap">Ini buku data contoh</span>
            <button type="button" onClick={onOpenSettings} className="whitespace-nowrap font-semibold underline underline-offset-4">
              Buat buku asli
            </button>
          </div>
        )}
        <TransactionEntryForm
          idPrefix="rec"
          keepDraft
          preset={preset}
          keyboardOpen={keyboardOpen}
          onClearPreset={onClearPreset}
          onOpenStock={() => onNavigate('stok')}
          afterKind={
            <button
              type="button"
              onClick={() => onNavigate('tagihan')}
              className="flex w-full items-center justify-between gap-2 rounded-lg bg-surface-muted px-3 text-left text-xs font-medium text-ink lg:hidden"
            >
              <span>Belum lunas / DP? Catat di Tagihan</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          }
        />
      </div>

      <aside className="space-y-5 lg:col-span-4">
        <div className="hidden rounded-xl border border-line bg-surface p-5 lg:block">
          <h2 className="text-sm font-semibold text-ink">Belum Dibayar / Tempo?</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Jika transaksi belum lunas atau ada DP pelanggan / tagihan pemasok, catat di tab{' '}
            <strong>Tagihan</strong> agar sisa cicilan terhitung otomatis.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('tagihan')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            Buka Tagihan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-semibold text-ink">Baru Saja Dicatat</h2>
            <button
              type="button"
              onClick={() => onNavigate('riwayat')}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Riwayat
            </button>
          </div>
          {recentEntries.length === 0 ? (
            <p className="py-5 text-xs text-[#5F6772]">Belum ada transaksi.</p>
          ) : (
            <ul className="divide-y divide-surface-muted">
              {recentEntries.map((tx) => {
                const isPos = tx.kind === 'masuk' || tx.kind === 'modal';
                const isNeu = tx.kind === 'transfer';
                return (
                  <li key={tx.id} className="flex items-start justify-between gap-3 py-3 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {tx.subcategory || tx.category}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">
                        {formatDateID(tx.date)} · {accountName(tx.accountId)}
                      </p>
                    </div>
                    <p
                      className={`num-tabular shrink-0 text-xs font-semibold ${
                        isNeu ? 'text-ink-muted' : isPos ? 'text-positive' : 'text-ink'
                      }`}
                    >
                      {isNeu ? '' : isPos ? '+' : '-'}
                      {formatRp(tx.amount)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
