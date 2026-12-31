import { useMemo, useState } from 'react';
import { ArrowRight, Building2, ChevronDown, ChevronUp, Download, LayoutDashboard, Share2 } from 'lucide-react';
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
  formatDateTimeID,
  formatDayDateID,
  formatMonthID,
  formatRp,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from '../utils/format';
import { ACCOUNT_TYPE_LABELS } from '../data/categories';
import { QUICK_PRESETS } from '../data/quickPresets';
import { getHeldGoldValue } from '../domain/bookkeeping/gold';
import { CashflowChart } from './CashflowChart';
import { InfoHint } from './InfoHint';
import { HubTile } from './HubTile';
import { RecentActivityList } from './RecentActivityList';
import { TodayCashLine } from './TodayCashLine';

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
      <p className="text-sm text-ink-muted">{formatDayDateID(new Date())}</p>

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
          <TodayCashLine today={today} className="mt-2 border-t border-line pt-2" />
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
            onClick={() => onStartRecord(QUICK_PRESETS.penjualan)}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Penjualan
          </button>
          <button
            type="button"
            onClick={() => onStartRecord(QUICK_PRESETS.jasa)}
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
            onClick={() => onStartRecord(QUICK_PRESETS.belanjaStok)}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
          >
            + Belanja Stok
          </button>
        </div>
      </section>

      {/* Dua pintu utama, mengikuti pembagian Area Kerja dan Kantor */}
      <section aria-label="Akses utama" className="grid grid-cols-2 gap-2 sm:gap-3">
        <HubTile
          label="Area Kerja"
          icon={LayoutDashboard}
          hint={lowStockCount > 0 ? `${lowStockCount} barang menipis` : 'Catat, riwayat, cek barang'}
          hintWarn={lowStockCount > 0}
          onClick={() => onNavigate('kerja')}
        />
        <HubTile
          label="Kantor"
          icon={Building2}
          hint={derived.dueDebtsCount > 0 ? `${derived.dueDebtsCount} tagihan perlu diperiksa` : 'Stok, kas, dan kontak'}
          hintWarn={derived.dueDebtsCount > 0}
          onClick={() => onNavigate('lainnya')}
        />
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

            <RecentActivityList entries={recent} onStartRecord={onStartRecord} />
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
