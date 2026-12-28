import { GoldLedgerRow } from '../domain/bookkeeping/gold';
import { formatDateID, formatRp } from '../utils/format';

interface GoldHistoryProps {
  rows: GoldLedgerRow[];
  accountName: (id: string) => string;
  onOpenGold: () => void;
}

/** Daftar uang Beli/Jual Emas pada segmen Emas di Riwayat (diubah lewat menu Beli Emas). */
export function GoldHistory({ rows, accountName, onOpenGold }: GoldHistoryProps) {
  const manage = (
    <button type="button" onClick={onOpenGold} className="min-h-11 px-2 text-sm font-semibold text-accent underline underline-offset-4">
      Kelola di Beli Emas
    </button>
  );

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface px-6 py-14 text-center">
        <p className="text-sm font-medium text-ink">Tidak ada catatan Beli/Jual Emas yang cocok</p>
        <p className="mt-1 text-xs text-ink-muted">
          Ubah filter atau catat pembelian dan penjualan di menu Beli Emas.
        </p>
        <div className="mt-3">{manage}</div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex justify-end border-b border-line px-2">{manage}</div>
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const inactive = r.status !== 'Aktif';
          const isSale = r.amount > 0;
          return (
            <li
              key={r.id}
              className={`flex items-start justify-between gap-4 px-4 py-3.5 text-sm sm:px-5 ${
                inactive ? 'opacity-60' : ''
              }`}
            >
              <div className="min-w-0">
                <p className={`break-words font-medium text-ink ${inactive ? 'line-through' : ''}`}>
                  {r.label}: {r.detail}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  <span className="num-tabular">{formatDateID(r.date)}</span>
                  {accountName(r.accountId) ? ` · ${accountName(r.accountId)}` : ''}
                </p>
                {inactive && (
                  <p className="mt-1 text-xs font-medium text-negative">{r.status}</p>
                )}
              </div>
              <span
                className={`num-tabular shrink-0 font-semibold ${
                  inactive ? 'text-ink-muted line-through' : isSale ? 'text-positive' : 'text-ink'
                }`}
              >
                {isSale ? '+' : '-'}
                {formatRp(Math.abs(r.amount))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
