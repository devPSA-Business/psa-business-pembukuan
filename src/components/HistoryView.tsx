import { GoldHistory } from './GoldHistory';
import { useMemo, useState } from 'react';
import { Ban, Download, Lock, Pencil, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { filterGoldLedger, getGoldLedger } from '../domain/bookkeeping/gold';
import { KIND_LABELS } from '../data/categories';
import { QuickEntryPreset, Transaction, TransactionKind } from '../types/bookkeeping';
import {
  addDays,
  daysFromToday,
  formatDateID,
  formatRp,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from '../utils/format';
import { useModalA11y } from '../hooks/useModalA11y';
import { CsvPeriod, monthCsvPeriod } from '../utils/csv';

interface HistoryViewProps {
  onOpenQuickEntry: (preset?: QuickEntryPreset) => void;
  onOpenGold: () => void;
}

type PeriodFilter = 'semua' | 'hari_ini' | '7_hari' | 'bulan_ini' | 'bulan_lalu';
type HistorySegment = 'kas' | 'emas';

export function HistoryView({ onOpenQuickEntry, onOpenGold }: HistoryViewProps) {
  const { state, isMonthClosed, voidTransaction, exportTransactionsCSV } = useBookkeeping();

  const [segment, setSegment] = useState<HistorySegment>('kas');
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<PeriodFilter>('bulan_ini');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [kindFilter, setKindFilter] = useState<'semua' | TransactionKind>('semua');
  const [accountFilter, setAccountFilter] = useState<string>('semua');
  const [showVoided, setShowVoided] = useState(false);

  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Tampilkan bertahap; kembali ke 50 baris setiap kali saringan berubah.
  const filterKey = [query, period, kindFilter, accountFilter, showVoided].join('|');
  const [page, setPage] = useState({ key: filterKey, limit: 50 });
  const limit = page.key === filterKey ? page.limit : 50;

  const today = toDateInputValue();
  const thisMonth = monthKeyOf(today);
  const prevMonth = shiftMonthKey(thisMonth, -1);

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';

  // CSV mengikuti periode yang sedang dipilih (kata cari dan filter lanjutan tidak ikut).
  const csv: { label: string; period?: CsvPeriod } =
    period === 'hari_ini'
      ? { label: 'CSV Hari Ini', period: { from: today, to: today, suffix: `hari-${today}` } }
      : period === '7_hari'
        ? { label: 'CSV 7 Hari', period: { from: addDays(-6), suffix: `7-hari-${today}` } }
        : period === 'bulan_ini'
          ? { label: 'CSV Bulan Ini', period: monthCsvPeriod(thisMonth) }
          : period === 'bulan_lalu'
            ? { label: 'CSV Bulan Lalu', period: monthCsvPeriod(prevMonth) }
            : { label: 'CSV Semua' };

  const matchesPeriod = (date: string) => {
    if (period === 'hari_ini') return date === today;
    if (period === '7_hari') return daysFromToday(date) >= -6;
    if (period === 'bulan_ini') return monthKeyOf(date) === thisMonth;
    if (period === 'bulan_lalu') return monthKeyOf(date) === prevMonth;
    return true;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.transactions]
      .filter((tx) => {
        if (!showVoided && tx.voided) return false;
        if (kindFilter !== 'semua' && tx.kind !== kindFilter) return false;
        if (
          accountFilter !== 'semua' &&
          tx.accountId !== accountFilter &&
          tx.toAccountId !== accountFilter
        ) {
          return false;
        }
        if (!matchesPeriod(tx.date)) return false;

        if (q) {
          const hay = [
            tx.category,
            tx.subcategory || '',
            tx.counterparty || '',
            tx.reference || '',
            tx.note || '',
            accountName(tx.accountId),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
      );
  }, [state.transactions, query, period, kindFilter, accountFilter, showVoided, today, thisMonth, prevMonth]);

  const goldRows = useMemo(
    () =>
      filterGoldLedger(getGoldLedger(state), {
        query,
        kind: kindFilter,
        accountId: accountFilter,
        showVoided,
        matchesDate: matchesPeriod,
        accountName,
      }),
    [state, query, kindFilter, accountFilter, showVoided, period, today, thisMonth, prevMonth]
  );

  const totals = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const tx of filtered) {
      if (tx.voided) continue;
      if (tx.kind === 'masuk') masuk += tx.amount;
      if (tx.kind === 'keluar') keluar += tx.amount;
    }
    return { masuk, keluar };
  }, [filtered]);

  const goldTotals = useMemo(() => {
    let jual = 0;
    let beli = 0;
    for (const row of goldRows) {
      if (row.status !== 'Aktif') continue;
      if (row.amount > 0) jual += row.amount;
      else beli += Math.abs(row.amount);
    }
    return { jual, beli };
  }, [goldRows]);

  const activeAdvancedCount =
    (kindFilter !== 'semua' ? 1 : 0) +
    (accountFilter !== 'semua' ? 1 : 0) +
    (showVoided ? 1 : 0);

  const confirmVoid = () => {
    if (!voidTarget) return;
    voidTransaction(voidTarget.id, voidReason || 'Koreksi salah input');
    setVoidTarget(null);
    setVoidReason('');
  };
  const voidModalRef = useModalA11y(Boolean(voidTarget), () => setVoidTarget(null));


  return (
    <div className="space-y-4">
      {/* Segmen Kas Toko | Emas */}
      <div
        role="tablist"
        aria-label="Sumber catatan riwayat"
        className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'kas'}
          onClick={() => setSegment('kas')}
          className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors ${
            segment === 'kas' ? 'bg-surface text-accent shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          Kas Toko ({filtered.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'emas'}
          onClick={() => setSegment('emas')}
          className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors ${
            segment === 'emas' ? 'bg-surface text-accent shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          Emas ({goldRows.length})
        </button>
      </div>

      {/* Calm compact toolbar */}
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid w-full grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1 sm:flex sm:w-auto">
            {(
              [
                ['hari_ini', 'Hari Ini'],
                ['7_hari', '7 Hari'],
                ['bulan_ini', 'Bulan Ini'],
                ['bulan_lalu', 'Bulan Lalu'],
                ['semua', 'Semua'],
              ] as [PeriodFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPeriod(id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  period === id
                    ? 'bg-white text-[#14171A] shadow-sm'
                    : 'text-[#5A6169] hover:text-[#14171A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'border-[#0F5C4D] bg-[#EDF5F3] text-[#0F5C4D]'
                  : 'border-[#D3D0C5] bg-white text-[#14171A] hover:bg-[#F6F6F3]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => exportTransactionsCSV(csv.period)}
              title={`${csv.label}: Kas Toko + Emas. Kata cari dan filter lain tidak ikut.`}
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
            >
              <Download className="h-3.5 w-3.5" />
              {csv.label}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6772]" />
            <input
              type="text"
              placeholder="Cari nama, kategori, atau nota..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-[#D3D0C5] bg-white py-2 pl-9 pr-3 text-sm text-[#14171A] placeholder:text-[#6B7280]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-muted">
            {segment === 'kas' ? (
              <>
                <span>
                  Masuk{' '}
                  <strong className="num-tabular font-semibold text-positive">
                    {formatRp(totals.masuk)}
                  </strong>
                </span>
                <span>
                  Keluar{' '}
                  <strong className="num-tabular font-semibold text-ink">
                    {formatRp(totals.keluar)}
                  </strong>
                </span>
              </>
            ) : (
              <>
                <span>
                  Jual{' '}
                  <strong className="num-tabular font-semibold text-positive">
                    {formatRp(goldTotals.jual)}
                  </strong>
                </span>
                <span>
                  Beli{' '}
                  <strong className="num-tabular font-semibold text-ink">
                    {formatRp(goldTotals.beli)}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-4 grid gap-3 border-t border-[#E4E2DA] pt-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-ink-muted">
              Jenis
              <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'semua' | TransactionKind)}
              className="mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink"
            >
              <option value="semua">Semua Jenis</option>
              <option value="masuk">Uang Masuk</option>
              <option value="keluar">Uang Keluar</option>
              <option value="transfer">Pindah Saldo</option>
              <option value="modal">Tambah Modal</option>
              <option value="prive">Ambil Pribadi</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-muted">
              Kas / Rekening
              <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink"
            >
              <option value="semua">Semua Kas / Rekening</option>
              {state.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
              </select>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#5A6169]">
              <input
                type="checkbox"
                checked={showVoided}
                onChange={(e) => setShowVoided(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#D3D0C5] accent-[#0F5C4D]"
              />
              Tampilkan transaksi dibatalkan
            </label>
          </div>
        )}
      </div>

      {segment === 'emas' ? (
        <GoldHistory rows={goldRows} accountName={accountName} onOpenGold={onOpenGold} />
      ) : (
      /* Ledger list */
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#14171A]">
              Tidak ada transaksi yang cocok
            </p>
            <p className="mt-1 text-xs text-[#5A6169]">
              Ubah filter atau catat transaksi baru.
            </p>
            <button
              type="button"
              onClick={() => onOpenQuickEntry({ kind: 'masuk' })}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B473B]"
            >
              <Plus className="h-4 w-4" />
              Catat Transaksi
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-riwayat w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E2DA] bg-[#FAF9F6] text-xs font-medium text-[#5A6169]">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Kas / Rekening</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DA]">
                {filtered.slice(0, limit).map((tx) => {
                  const locked = isMonthClosed(monthKeyOf(tx.date));
                  const isPositive = tx.kind === 'masuk' || tx.kind === 'modal';
                  const isNeutral = tx.kind === 'transfer';
                  const prefix = isNeutral ? '' : isPositive ? '+' : '-';

                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors hover:bg-[#FAF9F6] ${tx.voided ? 'opacity-55' : ''}`}
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 align-top text-xs text-[#5A6169]">
                        <span className="num-tabular">{formatDateID(tx.date)}</span>
                        {locked && (
                          <span className="mt-1 flex items-center gap-1 text-xs text-[#0F5C4D]">
                            <Lock className="h-3 w-3" /> Terkunci
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className={`text-sm font-medium text-[#14171A] ${tx.voided ? 'line-through' : ''}`}>
                          {tx.counterparty || tx.category}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5A6169]">
                          {KIND_LABELS[tx.kind]} · {tx.category}
                          {tx.subcategory ? ` / ${tx.subcategory}` : ''}
                          {tx.reference ? ` · ${tx.reference}` : ''}
                          {tx.inventoryItemId && tx.quantity ? ` · ${tx.quantity} unit stok` : ''}
                        </p>
                        {tx.voided && (
                          <p className="mt-1 text-xs font-medium text-[#B42318]">
                            Batal: {tx.voidReason || 'Koreksi'}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-[#5A6169]">
                        {tx.kind === 'transfer' && tx.toAccountId
                          ? `${accountName(tx.accountId)} → ${accountName(tx.toAccountId)}`
                          : accountName(tx.accountId)}
                      </td>
                      <td
                        className={`num-tabular whitespace-nowrap px-4 py-3.5 text-right align-top text-sm font-semibold ${
                          tx.voided
                            ? 'text-[#5F6772] line-through'
                            : isNeutral
                              ? 'text-[#5A6169]'
                              : isPositive
                                ? 'text-[#157347]'
                                : 'text-[#14171A]'
                        }`}
                      >
                        {prefix}
                        {formatRp(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        {!tx.voided && !locked ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenQuickEntry({ editTransaction: tx })}
                              aria-label={`Koreksi ${tx.counterparty || tx.category}`}
                              title="Koreksi"
                              className="inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span className="lg:hidden">Koreksi</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(tx);
                                setVoidReason('');
                              }}
                              aria-label={`Batalkan ${tx.counterparty || tx.category} (riwayat tetap tersimpan)`}
                              title="Batalkan"
                              className="inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-negative hover:bg-[#FEF2F2]"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span className="lg:hidden">Batalkan</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#5A6169]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
        {filtered.length > limit && (
          <button
            type="button"
            onClick={() => setPage({ key: filterKey, limit: limit + 50 })}
            className="min-h-11 w-full border-t border-line text-sm font-semibold text-accent"
          >
            Muat lagi ({filtered.length - limit} tersisa)
          </button>
        )}
          </div>
        )}
      </div>
      )}

      {/* Void with reason modal */}
      {voidTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-tx-title"
        >
          <div ref={voidModalRef} tabIndex={-1} className="w-full max-w-md rounded-xl border border-[#E4E2DA] bg-white p-6 shadow-xl outline-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="void-tx-title" className="text-base font-semibold text-[#14171A]">Batalkan Transaksi</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6169]">
                  {voidTarget.debtId
                    ? 'Transaksi ini terhubung dengan utang/piutang. Membatalkannya akan mengembalikan saldo akun dan memperbarui sisa tagihan terkait secara otomatis.'
                    : voidTarget.inventoryItemId && voidTarget.quantity
                      ? 'Transaksi ini terhubung dengan stok. Membatalkannya akan mengembalikan saldo akun dan menyesuaikan kembali jumlah stok secara otomatis.'
                      : 'Transaksi tetap tersimpan sebagai arsip koreksi dan saldo akun dikembalikan otomatis.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                aria-label="Tutup"
                className="rounded-md p-1 text-[#5A6169] hover:bg-[#F0EFE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-lg bg-[#F6F6F3] px-3.5 py-2.5 text-xs">
              <p className="font-medium text-[#14171A]">
                {voidTarget.counterparty || voidTarget.category}
              </p>
              <p className="num-tabular mt-0.5 text-ink-muted">
                {formatDateID(voidTarget.date)} · {KIND_LABELS[voidTarget.kind]} · {formatRp(voidTarget.amount)}
              </p>
              <p className="mt-0.5 text-ink-muted">
                Akun:{' '}
                {voidTarget.kind === 'transfer' && voidTarget.toAccountId
                  ? `${accountName(voidTarget.accountId)} → ${accountName(voidTarget.toAccountId)}`
                  : accountName(voidTarget.accountId)}
              </p>
            </div>
            <div className="mt-4">
              <label htmlFor="void-reason" className="block text-sm font-medium text-[#14171A]">
                Alasan pembatalan
              </label>
              <input
                id="void-reason"
                type="text"
                autoFocus
                placeholder="Mis. Salah nominal / input ganda"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm text-[#14171A]"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-lg border border-[#D3D0C5] px-4 py-2 text-sm font-medium text-[#14171A]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmVoid}
                className="rounded-lg bg-[#B42318] px-4 py-2 text-sm font-medium text-white hover:bg-[#911C13]"
              >
                Tandai Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
