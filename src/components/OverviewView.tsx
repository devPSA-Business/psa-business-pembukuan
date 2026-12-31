import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Download, FileBarChart2, Package, Plus, Receipt, Share2, Users } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { AppSubTab, QuickEntryPreset, ViewTab } from '../types/bookkeeping';
import {
  getMonthlySummary,
  getRecentCashflowSeries,
  needsBackupReminder,
  getRecentActivity,
  getDayCash,
} from '../utils/analytics';
import {
  canShareFiles,
  formatDateID,
  formatDateTimeID,
  formatMonthID,
  formatRp,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from '../utils/format';
import { ACCOUNT_TYPE_LABELS, KIND_LABELS } from '../data/categories';
import { getHeldGoldValue } from '../domain/bookkeeping/gold';
import { CashflowChart } from './CashflowChart';
import { InfoHint } from './InfoHint';

interface OverviewViewProps {
  onNavigate: (tab: ViewTab, subTab?: AppSubTab) => void;
  onStartRecord: (preset: QuickEntryPreset) => void;
  onOpenSettings: () => void;
}

export function OverviewView({ onNavigate, onStartRecord, onOpenSettings }: OverviewViewProps) {
  const { state, lastBackupAt, exportBackupJSON, shareBackupJSON } = useBookkeeping();
  const derived = useBookkeepingDerived();
  const [showChart, setShowChart] = useState(false);

  const thisMonth = monthKeyOf(toDateInputValue());
  const prevMonth = shiftMonthKey(thisMonth, -1);
  const lastBackupDay = lastBackupAt ? toDateInputValue(new Date(lastBackupAt)) : null;
  const needsBackup = needsBackupReminder(state, lastBackupDay);
  const canShare = canShareFiles();

  const { summary, prevSummary, series, recent } = useMemo(
    () => ({
      summary: getMonthlySummary(state, thisMonth),
      prevSummary: getMonthlySummary(state, prevMonth),
      series: getRecentCashflowSeries(state, 6, thisMonth),
      recent: getRecentActivity(state),
    }),
    [state, thisMonth, prevMonth]
  );

  const totalCash = derived.totalCash;
  const heldGold = getHeldGoldValue(state);
  const today = getDayCash(state, toDateInputValue());
  const totalInv = derived.totalInventoryValue;
  const lowStockCount = derived.lowStockCount;
  const allReminders = derived.reminders;
  const urgentReminders = allReminders.filter((r) => r.urgency === 'mendesak');
  const routineReminders = allReminders.filter((r) => r.urgency === 'rutin');

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';
  const cashSurplusDelta = summary.cashSurplus - prevSummary.cashSurplus;

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Sample data quiet notice */}
      {state.usingSampleData && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-accent-soft px-3 text-xs text-ink">
          <span className="whitespace-nowrap">Ini buku <strong>data contoh</strong></span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 whitespace-nowrap font-semibold text-accent underline underline-offset-4 hover:text-accent-hover"
          >
            Buat buku asli
          </button>
        </div>
      )}

      {/* Pengingat cadangan: data hanya tersimpan di perangkat ini */}
      {needsBackup && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-line bg-warning-soft px-3 py-3 text-sm text-warning-ink">
          <p className="w-full min-w-0 leading-relaxed sm:w-auto sm:flex-1">
            <strong>Data Anda hanya ada di HP ini.</strong>{' '}
            {lastBackupAt
              ? `Cadangan terakhir ${formatDateTimeID(lastBackupAt)}.`
              : 'Belum pernah dicadangkan.'}
          </p>
          <button
            type="button"
            onClick={canShare ? shareBackupJSON : exportBackupJSON}
            className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-warning-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#78350F] sm:w-auto"
          >
            {canShare ? <Share2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {canShare ? 'Bagikan Cadangan' : 'Unduh Cadangan'}
          </button>
        </div>
      )}

      {/* Ringkasan: satu angka utama + dua angka pendamping. Kekayaan bersih ada di Laporan. */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="px-4 py-3 sm:p-6">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-ink-muted">Uang Siap Pakai</span>
            <InfoHint
              title="Uang Siap Pakai"
              description="Gabungan uang nyata yang bisa dipakai sekarang di laci tunai, rekening bank, dan saldo QRIS."
            />
          </div>
          <p className="num-tabular mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {formatRp(totalCash)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Dari {state.accounts.length} kas &amp; rekening</p>
          {heldGold > 0 && (
            <p className="num-tabular mt-1 text-sm text-ink-muted">Emas disimpan: {formatRp(heldGold)}</p>
          )}
          <p className="num-tabular mt-2 border-t border-line pt-2 text-sm text-ink">
            <span className="font-semibold">Hari ini:</span> masuk {formatRp(today.masuk)} · keluar {formatRp(today.keluar)}
            {today.modal > 0 && ` · modal +${formatRp(today.modal)}`}
            {today.penyesuaian !== 0 && ` · penyesuaian ${today.penyesuaian > 0 ? '+' : '-'}${formatRp(Math.abs(today.penyesuaian))}`}
            {today.prive > 0 && ` · pribadi -${formatRp(today.prive)}`}
            {today.emas !== 0 && ` · emas ${today.emas > 0 ? '+' : '-'}${formatRp(Math.abs(today.emas))}`}
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-line border-t border-line">
          <div className="min-w-0 p-3 sm:p-5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-ink-muted">
                Selisih Kas {formatMonthID(thisMonth).split(' ')[0]}
              </span>
              <InfoHint
                title="Selisih Kas Bulan Ini"
                description="Uang masuk usaha dikurangi uang keluar usaha bulan ini (tidak termasuk modal pribadi, ambil pribadi, pindah akun, atau Beli/Jual Emas). Belanja stok ikut mengurangi, jadi bulan restok besar bisa tampak minus padahal barangnya masih ada di rak."
              />
            </div>
            <p
              className={`num-tabular mt-1.5 break-words text-lg font-semibold tracking-tight sm:text-2xl ${
                summary.cashSurplus >= 0 ? 'text-accent' : 'text-negative'
              }`}
            >
              {formatRp(summary.cashSurplus)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {prevSummary.txCount > 0
                ? `${cashSurplusDelta >= 0 ? 'Naik' : 'Turun'} ${formatRp(Math.abs(cashSurplusDelta))} dari bulan lalu`
                : `Masuk ${formatRp(summary.incomeTotal)} · Keluar ${formatRp(summary.expenseTotal)}`}
            </p>
          </div>

          <div className="min-w-0 p-3 sm:p-5">
            <span className="text-xs font-medium text-ink-muted">Belanja Stok Bulan Ini</span>
            <p className="num-tabular mt-1.5 break-words text-lg font-semibold tracking-tight text-ink sm:text-2xl">
              {formatRp(summary.stockPurchaseExpense)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Stok modal {formatRp(totalInv)}
              {lowStockCount > 0 ? (
                <span className="font-semibold text-warning"> · {lowStockCount} menipis</span>
              ) : (
                ' · aman'
              )}
            </p>
          </div>
        </div>

        {/* Catat cepat: empat yang paling sering */}
        <div className="grid grid-cols-2 gap-2 border-t border-line p-3 sm:grid-cols-4 sm:p-4">
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'masuk', category: 'Penjualan Retail Perhiasan' })}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Penjualan
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'masuk', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Cuci & Ultrasonic' })}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Jasa
          </button>
          <button
            type="button"
            onClick={() => onNavigate('emas')}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Beli Emas
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'keluar', category: 'Belanja Stok Barang', subcategory: 'Stok Cincin & Gelang' })}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Belanja Stok
          </button>
        </div>
      </section>

      {/* Akses utama: pintasan operasional tanpa menggandakan alur pencatatan. */}
      <section aria-labelledby="akses-utama-title">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div>
            <h2 id="akses-utama-title" className="text-base font-semibold text-ink">Akses utama</h2>
            <p className="mt-0.5 text-xs text-ink-muted">Buka bagian usaha yang paling sering diperiksa</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('stok')}
            className="min-w-0 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-accent hover:bg-surface-muted"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Package className="h-4 w-4" />
            </span>
            <span className="mt-2 block text-sm font-semibold text-ink">Stok</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink-muted">
              {lowStockCount > 0 ? `${lowStockCount} barang menipis` : 'Persediaan barang usaha'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tagihan')}
            className="min-w-0 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-accent hover:bg-surface-muted"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Receipt className="h-4 w-4" />
            </span>
            <span className="mt-2 block text-sm font-semibold text-ink">Hutang &amp; Piutang</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink-muted">
              {derived.dueDebtsCount > 0 ? `${derived.dueDebtsCount} perlu diperiksa` : 'Pantau tagihan dan kewajiban'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kontak')}
            className="min-w-0 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-accent hover:bg-surface-muted"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Users className="h-4 w-4" />
            </span>
            <span className="mt-2 block text-sm font-semibold text-ink">Kontak</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink-muted">Pelanggan &amp; pemasok</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="min-w-0 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-accent hover:bg-surface-muted"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <FileBarChart2 className="h-4 w-4" />
            </span>
            <span className="mt-2 block text-sm font-semibold text-ink">Laporan</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink-muted">Ringkasan &amp; tutup buku</span>
          </button>
        </div>
      </section>

      {/* Main Split: Reminders (Mendesak & Rutin) + Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pengingat Bisnis */}
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-6 min-w-0 lg:col-span-6">
          <div className="border-b border-line pb-4">
            <h2 className="text-base font-semibold text-ink">Perlu Tindakan</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Yang mendesak di atas, pengingat rutin di bawah
            </p>
          </div>

          {allReminders.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted">
              Semua aman dan rapi — belum ada pengingat mendesak maupun rutin saat ini.
            </p>
          ) : (
            <div className="mt-4 space-y-5">
              {urgentReminders.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-negative">Mendesak</p>
                  <ul className="mt-1 divide-y divide-surface-muted">
                    {urgentReminders.map((item) => (
                      <li key={item.id} className="py-3 last:pb-0">
                        <p className="text-sm font-medium text-ink">{item.title}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{item.detail}</p>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.actionView, item.actionSubTab)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                        >
                          {item.actionLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {routineReminders.length > 0 && (
                <div className={urgentReminders.length > 0 ? 'border-t border-line pt-4' : ''}>
                  <p className="text-xs font-semibold text-ink-muted">Rutin &amp; Pengingat Ringan</p>
                  <ul className="mt-1 divide-y divide-surface-muted">
                    {routineReminders.map((item) => (
                      <li key={item.id} className="py-3 last:pb-0">
                        <p className="text-sm font-medium text-ink">{item.title}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{item.detail}</p>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.actionView, item.actionSubTab)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                        >
                          {item.actionLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent tx + Account balances */}
        <div className="space-y-6 min-w-0 lg:col-span-6">
          <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
            <div className="flex items-center justify-between border-b border-line pb-3.5">
              <h2 className="text-base font-semibold text-ink">Saldo per Kas &amp; Rekening</h2>
              <button
                type="button"
                onClick={() => onNavigate('kas')}
                className="whitespace-nowrap text-xs font-semibold text-accent hover:underline"
              >
                Kelola kas &amp; rekening
              </button>
            </div>
            <ul className="divide-y divide-surface-muted">
              {state.accounts.map((acc) => {
                const bal = derived.accountBalances[acc.id] ?? 0;
                return (
                  <li key={acc.id} className="flex items-center justify-between gap-4 py-2.5 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{acc.name}</p>
                      <p className="text-xs text-ink-muted">{ACCOUNT_TYPE_LABELS[acc.type]}</p>
                    </div>
                    <p
                      className={`num-tabular shrink-0 text-sm font-semibold ${
                        bal < 0 ? 'text-negative' : 'text-ink'
                      }`}
                    >
                      {formatRp(bal)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 className="text-base font-semibold text-ink">Catatan Terakhir</h2>
              <button
                type="button"
                onClick={() => onNavigate('riwayat')}
                className="whitespace-nowrap text-xs font-semibold text-accent hover:underline"
              >
                Lihat riwayat
              </button>
            </div>

            {recent.length === 0 ? (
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
                {recent.map((entry) => {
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
            )}
          </div>
        </div>
      </section>

      {/* Progressive disclosure: 6-month chart */}
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <button
          type="button"
          onClick={() => setShowChart((v) => !v)}
          aria-expanded={showChart}
          className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left sm:px-6 transition-colors hover:bg-[#FAF9F6]"
        >
          <div>
            <p className="text-sm font-semibold text-ink">
              Grafik 6 Bulan &amp; Perbandingan Retail vs Jasa
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              Buka kapan saja untuk melihat tren pemasukan dan pengeluaran
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent">
            {showChart ? 'Sembunyikan' : 'Tampilkan'}
            {showChart ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showChart && (
          <div className="border-t border-line p-4 sm:p-6">
            <CashflowChart data={series} />
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-ink-muted">Penjualan Retail</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-ink">
                  {formatRp(summary.retailIncome)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Jasa Perawatan</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-ink">
                  {formatRp(summary.serviceIncome)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-ink-muted">Belanja Stok Bulan Ini</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-ink">
                  {formatRp(summary.stockPurchaseExpense)}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
