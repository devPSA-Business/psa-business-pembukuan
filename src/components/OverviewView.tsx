import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Download, Plus, Share2 } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { AppSubTab, QuickEntryPreset, ViewTab } from '../types/bookkeeping';
import {
  getMonthlySummary,
  getRecentCashflowSeries,
  needsBackupReminder,
  getRecentActivity,
} from '../utils/analytics';
import {
  canShareFiles,
  formatDateID,
  formatMonthID,
  formatRp,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from '../utils/format';
import { ACCOUNT_TYPE_LABELS, KIND_LABELS } from '../data/categories';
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
  const totalInv = derived.totalInventoryValue;
  const lowStockCount = derived.lowStockCount;
  const allReminders = derived.reminders;
  const urgentReminders = allReminders.filter((r) => r.urgency === 'mendesak');
  const routineReminders = allReminders.filter((r) => r.urgency === 'rutin');

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';
  const profitDelta = summary.netProfit - prevSummary.netProfit;

  return (
    <div className="space-y-6">
      {/* Sample data quiet notice */}
      {state.usingSampleData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9E6E2] bg-[#EDF5F3] px-4 py-3 text-xs text-[#1E3B35]">
          <p>
            Menampilkan <strong>data contoh</strong> usaha perhiasan agar mudah dicoba.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="whitespace-nowrap shrink-0 font-semibold text-[#0F5C4D] underline underline-offset-4 hover:text-[#0B473B]"
          >
            Atur / Buku Kosong
          </button>
        </div>
      )}

      {/* Pengingat cadangan: data hanya tersimpan di perangkat ini */}
      {needsBackup && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3D19E] bg-[#FEF6E7] px-4 py-3.5 text-sm text-[#92400E]">
          <p className="min-w-0 flex-1 leading-relaxed">
            <strong>Data Anda hanya ada di HP ini.</strong>{' '}
            {lastBackupDay
              ? `Cadangan terakhir ${formatDateID(lastBackupDay)}. Simpan salinan baru supaya aman jika HP hilang atau rusak.`
              : 'Anda belum pernah membuat cadangan. Simpan salinan supaya aman jika HP hilang atau rusak.'}
          </p>
          <button
            type="button"
            onClick={canShare ? shareBackupJSON : exportBackupJSON}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#92400E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#78350F]"
          >
            {canShare ? <Share2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {canShare ? 'Bagikan Cadangan' : 'Unduh Cadangan'}
          </button>
        </div>
      )}

      {/* Ringkasan: satu angka utama + dua angka pendamping. Kekayaan bersih ada di Laporan. */}
      <section className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-[#5A6169]">Uang Siap Pakai</span>
            <InfoHint
              title="Uang Siap Pakai"
              description="Gabungan uang nyata yang bisa dipakai sekarang di laci tunai, rekening bank, dan saldo QRIS."
            />
          </div>
          <p className="num-tabular mt-1.5 text-3xl font-bold tracking-tight text-[#14171A] sm:text-4xl">
            {formatRp(totalCash)}
          </p>
          <p className="mt-1 text-xs text-[#5A6169]">Dari {state.accounts.length} kas &amp; rekening</p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-[#E4E2DA] border-t border-[#E4E2DA]">
          <div className="p-4 sm:p-5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[#5A6169]">
                Selisih Kas {formatMonthID(thisMonth).split(' ')[0]}
              </span>
              <InfoHint
                title="Selisih Kas Bulan Ini"
                description="Uang masuk usaha dikurangi uang keluar usaha bulan ini (tidak termasuk modal pribadi, ambil pribadi, pindah akun, atau Buyback Emas). Belanja stok ikut mengurangi, jadi bulan restok besar bisa tampak minus padahal barangnya masih ada di rak."
              />
            </div>
            <p
              className={`num-tabular mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl ${
                summary.netProfit >= 0 ? 'text-[#0F5C4D]' : 'text-[#B42318]'
              }`}
            >
              {formatRp(summary.netProfit)}
            </p>
            <p className="mt-1 text-xs text-[#5A6169]">
              {prevSummary.txCount > 0
                ? `${profitDelta >= 0 ? 'Naik' : 'Turun'} ${formatRp(Math.abs(profitDelta))} dari bulan lalu`
                : `Masuk ${formatRp(summary.incomeTotal)} · Keluar ${formatRp(summary.expenseTotal)}`}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <span className="text-xs font-medium text-[#5A6169]">Belanja Stok Bulan Ini</span>
            <p className="num-tabular mt-1.5 text-xl font-semibold tracking-tight text-[#14171A] sm:text-2xl">
              {formatRp(summary.stockPurchaseExpense)}
            </p>
            <p className="mt-1 text-xs text-[#5A6169]">
              Stok modal {formatRp(totalInv)}
              {lowStockCount > 0 ? (
                <span className="font-semibold text-[#B45309]"> · {lowStockCount} menipis</span>
              ) : (
                ' · aman'
              )}
            </p>
          </div>
        </div>

        {/* Quick jumps straight into centered Catat page */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E4E2DA] bg-[#FAF9F6] px-6 py-3.5">
          <span className="mr-1 text-xs font-medium text-[#5A6169]">Catat cepat:</span>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'masuk', category: 'Penjualan Retail Perhiasan' })}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            + Penjualan
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'masuk', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Cuci & Ultrasonic' })}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            + Jasa Perawatan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('emas')}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            + Beli Emas
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'keluar', category: 'Belanja Stok Barang', subcategory: 'Stok Cincin & Gelang' })}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            + Belanja Stok
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'keluar', category: 'Operasional Toko', subcategory: 'Listrik & Air' })}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            + Listrik &amp; Air
          </button>
          <button
            type="button"
            onClick={() => onStartRecord({ kind: 'transfer', category: 'Pindah Saldo Internal', subcategory: 'Cairkan QRIS ke Bank' })}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#14171A] hover:border-[#0F5C4D] hover:text-[#0F5C4D]"
          >
            Pindah Saldo
          </button>
        </div>
      </section>

      {/* Main Split: Reminders (Mendesak & Rutin) + Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pengingat Bisnis */}
        <div className="rounded-xl border border-[#E4E2DA] bg-white p-6 min-w-0 lg:col-span-6">
          <div className="border-b border-[#E4E2DA] pb-4">
            <h2 className="text-base font-semibold text-[#14171A]">Perlu Tindakan</h2>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              Yang mendesak di atas, pengingat rutin di bawah
            </p>
          </div>

          {allReminders.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#5A6169]">
              Semua aman dan rapi — belum ada pengingat mendesak maupun rutin saat ini.
            </p>
          ) : (
            <div className="mt-4 space-y-5">
              {urgentReminders.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#B42318]">Mendesak</p>
                  <ul className="mt-1 divide-y divide-[#F0EFE9]">
                    {urgentReminders.map((item) => (
                      <li key={item.id} className="py-3 last:pb-0">
                        <p className="text-sm font-medium text-[#14171A]">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[#5A6169]">{item.detail}</p>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.actionView, item.actionSubTab)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C4D] hover:underline"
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
                <div className={urgentReminders.length > 0 ? 'border-t border-[#E4E2DA] pt-4' : ''}>
                  <p className="text-xs font-semibold text-[#5A6169]">Rutin &amp; Pengingat Ringan</p>
                  <ul className="mt-1 divide-y divide-[#F0EFE9]">
                    {routineReminders.map((item) => (
                      <li key={item.id} className="py-3 last:pb-0">
                        <p className="text-sm font-medium text-[#14171A]">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[#5A6169]">{item.detail}</p>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.actionView, item.actionSubTab)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C4D] hover:underline"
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
          <div className="rounded-xl border border-[#E4E2DA] bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#E4E2DA] pb-3.5">
              <h2 className="text-base font-semibold text-[#14171A]">Saldo per Kas &amp; Rekening</h2>
              <button
                type="button"
                onClick={() => onNavigate('kas')}
                className="whitespace-nowrap text-xs font-semibold text-[#0F5C4D] hover:underline"
              >
                Kelola kas &amp; rekening
              </button>
            </div>
            <ul className="divide-y divide-[#F0EFE9]">
              {state.accounts.map((acc) => {
                const bal = derived.accountBalances[acc.id] ?? 0;
                return (
                  <li key={acc.id} className="flex items-center justify-between gap-4 py-2.5 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#14171A]">{acc.name}</p>
                      <p className="text-xs text-[#5A6169]">{ACCOUNT_TYPE_LABELS[acc.type]}</p>
                    </div>
                    <p
                      className={`num-tabular shrink-0 text-sm font-semibold ${
                        bal < 0 ? 'text-[#B42318]' : 'text-[#14171A]'
                      }`}
                    >
                      {formatRp(bal)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-[#E4E2DA] bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#E4E2DA] pb-4">
              <h2 className="text-base font-semibold text-[#14171A]">Catatan Terakhir</h2>
              <button
                type="button"
                onClick={() => onNavigate('riwayat')}
                className="whitespace-nowrap text-xs font-semibold text-[#0F5C4D] hover:underline"
              >
                Lihat riwayat
              </button>
            </div>

            {recent.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[#5A6169]">Belum ada catatan.</p>
                <button
                  type="button"
                  onClick={() => onStartRecord({ kind: 'masuk' })}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B473B]"
                >
                  <Plus className="h-4 w-4" />
                  Mulai Mencatat
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#E4E2DA]">
                {recent.map((entry) => {
                  if (entry.source === 'emas') {
                    const row = entry.row;
                    return (
                      <li key={row.id} className="flex items-start justify-between gap-4 py-3 last:pb-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#14171A]">{row.detail}</p>
                          <p className="mt-0.5 truncate text-xs text-[#5A6169]">
                            {formatDateID(row.date)} · {row.label} · {accountName(row.accountId)}
                          </p>
                        </div>
                        <p className={`num-tabular shrink-0 text-sm font-semibold ${row.amount > 0 ? 'text-[#157347]' : 'text-[#14171A]'}`}>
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
                        <p className="truncate text-sm font-medium text-[#14171A]">
                          {tx.counterparty || tx.subcategory || tx.category}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#5A6169]">
                          {formatDateID(tx.date)} ·{' '}
                          {tx.subcategory ? tx.subcategory : KIND_LABELS[tx.kind]} ·{' '}
                          {accountName(tx.accountId)}
                        </p>
                      </div>
                      <p
                        className={`num-tabular shrink-0 text-sm font-semibold ${
                          isNeutral
                            ? 'text-[#5A6169]'
                            : isPositive
                              ? 'text-[#157347]'
                              : 'text-[#14171A]'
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
      <section className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        <button
          type="button"
          onClick={() => setShowChart((v) => !v)}
          aria-expanded={showChart}
          className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-[#FAF9F6]"
        >
          <div>
            <p className="text-sm font-semibold text-[#14171A]">
              Grafik 6 Bulan &amp; Perbandingan Retail vs Jasa
            </p>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              Buka kapan saja untuk melihat tren pemasukan dan pengeluaran
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0F5C4D]">
            {showChart ? 'Sembunyikan' : 'Tampilkan'}
            {showChart ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showChart && (
          <div className="border-t border-[#E4E2DA] p-6">
            <CashflowChart data={series} />
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E4E2DA] pt-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#5A6169]">Penjualan Retail</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-[#14171A]">
                  {formatRp(summary.retailIncome)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A6169]">Jasa Perawatan</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-[#14171A]">
                  {formatRp(summary.serviceIncome)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-[#5A6169]">Belanja Stok Bulan Ini</p>
                <p className="num-tabular mt-1 text-sm font-semibold text-[#14171A]">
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
