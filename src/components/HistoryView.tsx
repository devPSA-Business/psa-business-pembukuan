import { GoldHistory } from './GoldHistory';
import { isCashAdjustment } from '../utils/analytics';
import { useMemo, useState } from 'react';
import { Ban, Download, Lock, Pencil, Plus, Search, Share2, SlidersHorizontal, X } from 'lucide-react';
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
import { buildReceiptFor, canShareReceipt, shareText } from '../utils/receipt';
import { useToast } from '../context/ToastContext';
import { CsvPeriod, monthCsvPeriod } from '../utils/csv';
import { negativeBalanceWarning } from '../domain/bookkeeping/negativeBalance';
import { voidNotice } from '../domain/bookkeeping/voidNotice';

interface HistoryViewProps {
  onOpenQuickEntry: (preset?: QuickEntryPreset) => void;
  onOpenGold: () => void;
}

type PeriodFilter = 'semua' | 'hari_ini' | '7_hari' | 'bulan_ini' | 'bulan_lalu';
type HistorySegment = 'kas' | 'emas';

export function HistoryView({ onOpenQuickEntry, onOpenGold }: HistoryViewProps) {
  const { notify } = useToast();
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
  const [voidError, setVoidError] = useState('');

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
      if (tx.voided || isCashAdjustment(tx)) continue;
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

  const voidWarning = voidTarget
    ? negativeBalanceWarning(state, { type: 'transaction/void', id: voidTarget.id, reason: '' })
    : null;

  const confirmVoid = () => {
    if (!voidTarget) return;
    const succeeded = voidTransaction(voidTarget.id, voidReason || 'Koreksi salah input');
    if (!succeeded) {
      setVoidError('Transaksi belum berhasil dibatalkan. Periksa pesan kesalahan, lalu coba lagi.');
      return;
    }
    setVoidTarget(null);
    setVoidReason('');
    setVoidError('');
  };
  const voidModalRef = useModalA11y(Boolean(voidTarget), () => setVoidTarget(null));


  const shareReceipt = async (tx: Transaction) => {
    const text = buildReceiptFor(tx, state.transactions, state.businessName, (id) => state.inventory.find((i) => i.id === id)?.name);
    const result = await shareText(text);
    if (result === 'disalin') notify('Bukti bayar disalin. Tempel di WhatsApp.');
    if (result === 'gagal') notify('Bukti bayar tidak bisa dibagikan. Coba buka di Chrome.', 'error');
  };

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
      <div className="rounded-xl border border-line bg-surface p-3 sm:p-5">
        <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-surface-muted p-1 sm:inline-flex sm:gap-1">
          {(
            [
              ['hari_ini', 'Hari ini'],
              ['7_hari', '7 hari'],
              ['bulan_ini', 'Bln ini'],
              ['bulan_lalu', 'Bln lalu'],
              ['semua', 'Semua'],
            ] as [PeriodFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              aria-pressed={period === id}
              className={`min-w-0! whitespace-nowrap rounded-md px-0.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                period === id ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-2 flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              aria-label="Cari nama, kategori, atau nota"
              placeholder="Cari..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-line-strong bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            aria-label={activeAdvancedCount > 0 ? `Filter (${activeAdvancedCount} aktif)` : 'Filter'}
            title="Filter"
            className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              showAdvanced || activeAdvancedCount > 0
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line-strong bg-surface text-ink hover:bg-canvas'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeAdvancedCount > 0 && <span className="num-tabular">{activeAdvancedCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsCSV(csv.period)}
            aria-label={csv.label}
            title={`${csv.label}: Kas Toko + Emas. Kata cari dan filter lain tidak ikut.`}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
        </div>

        <div className="mt-2">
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
          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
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

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={showVoided}
                onChange={(e) => setShowVoided(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-line-strong accent-accent"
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
            <p className="text-sm font-medium text-ink">
              Tidak ada transaksi yang cocok
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Ubah filter atau catat transaksi baru.
            </p>
            <button
              type="button"
              onClick={() => onOpenQuickEntry({ kind: 'masuk' })}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              Catat Transaksi
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-riwayat w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-[#FAF9F6] text-xs font-medium text-ink-muted">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Kas / Rekening</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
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
                      <td className="whitespace-nowrap px-5 py-3.5 align-top text-xs text-ink-muted">
                        <span className="num-tabular">{formatDateID(tx.date)}</span>
                        {locked && (
                          <span className="mt-1 flex items-center gap-1 text-xs text-accent">
                            <Lock className="h-3 w-3" /> Terkunci
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className={`text-sm font-medium text-ink ${tx.voided ? 'line-through' : ''}`}>
                          {tx.counterparty || tx.category}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {KIND_LABELS[tx.kind]} · {tx.category}
                          {tx.subcategory ? ` / ${tx.subcategory}` : ''}
                          {tx.reference ? ` · ${tx.reference}` : ''}
                          {tx.inventoryItemId && tx.quantity ? ` · ${tx.quantity} unit stok` : ''}
                        </p>
                        {tx.voided && (
                          <p className="mt-1 text-xs font-medium text-negative">
                            Batal: {tx.voidReason || 'Koreksi'}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-ink-muted">
                        {tx.kind === 'transfer' && tx.toAccountId
                          ? `${accountName(tx.accountId)} → ${accountName(tx.toAccountId)}`
                          : accountName(tx.accountId)}
                      </td>
                      <td
                        className={`num-tabular whitespace-nowrap px-4 py-3.5 text-right align-top text-sm font-semibold ${
                          tx.voided
                            ? 'text-[#5F6772] line-through'
                            : isNeutral
                              ? 'text-ink-muted'
                              : isPositive
                                ? 'text-positive'
                                : 'text-ink'
                        }`}
                      >
                        {prefix}
                        {formatRp(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        {canShareReceipt(tx) && (
                          <button
                            type="button"
                            onClick={() => shareReceipt(tx)}
                            aria-label={`Bagikan bukti bayar ${tx.counterparty || tx.category}`}
                            title="Bagikan bukti bayar"
                            className="mr-1 inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-accent hover:bg-accent-soft"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            <span className="lg:hidden">Struk</span>
                          </button>
                        )}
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
                          <span className="text-xs text-ink-muted">—</span>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-tx-title"
        >
          <div ref={voidModalRef} tabIndex={-1} className="w-full max-w-md rounded-xl border border-line bg-white p-6 shadow-xl outline-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="void-tx-title" className="text-base font-semibold text-ink">Batalkan Transaksi</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {voidTarget.debtId
                    ? 'Transaksi ini terhubung dengan utang/piutang. Membatalkannya akan mengembalikan saldo akun dan memperbarui sisa tagihan terkait secara otomatis.'
                    : voidTarget.inventoryItemId && voidTarget.quantity
                      ? 'Transaksi ini terhubung dengan stok. Membatalkannya akan mengembalikan saldo akun dan menyesuaikan kembali jumlah stok secara otomatis.'
                      : 'Transaksi tetap tersimpan sebagai arsip koreksi dan saldo akun dikembalikan otomatis.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVoidTarget(null);
                  setVoidReason('');
                  setVoidError('');
                }}
                aria-label="Tutup"
                className="rounded-md p-1 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-lg bg-canvas px-3.5 py-2.5 text-xs">
              <p className="font-medium text-ink">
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
            {voidNotice(voidTarget) && (
              <p className="mt-3 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
                {voidNotice(voidTarget)}
              </p>
            )}
            {voidWarning && (
              <p className="mt-3 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
                {voidWarning}
              </p>
            )}
            <div className="mt-4">
              <label htmlFor="void-reason" className="block text-sm font-medium text-ink">
                Alasan pembatalan
              </label>
              <input
                id="void-reason"
                type="text"
                autoFocus
                placeholder="Mis. Salah nominal / input ganda"
                value={voidReason}
                onChange={(e) => {
                  setVoidReason(e.target.value);
                  setVoidError('');
                }}
                className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm text-ink"
              />
            </div>
            {voidError && (
              <p className="mt-3 rounded-lg border border-negative/30 bg-[#FEF2F2] px-3 py-2 text-sm text-negative" role="alert">
                {voidError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setVoidTarget(null);
                  setVoidReason('');
                  setVoidError('');
                }}
                className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmVoid}
                className="rounded-lg bg-negative px-4 py-2 text-sm font-medium text-white hover:bg-[#911C13]"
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
