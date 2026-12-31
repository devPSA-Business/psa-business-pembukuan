import { ConfirmDialog } from './ConfirmDialog';
import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Lock,
  Unlock,
} from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { buildStrategicRecommendations, getMonthlySummary } from '../utils/analytics';
import {
  formatDateID,
  formatMonthID,
  formatRp,
  isMonthClosedEntry,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from '../utils/format';
import { ReportTab } from '../types/bookkeeping';
import { InfoHint } from './InfoHint';
import { ReconciliationTab } from './reports/ReconciliationTab';

interface ReportsViewProps {
  tab: ReportTab;
  onTabChange: (tab: ReportTab) => void;
}

export function ReportsView({ tab, onTabChange }: ReportsViewProps) {
  const { state, derived, isMonthClosed, toggleMonthClosure, exportTransactionsCSV } =
    useBookkeeping();
  const [confirmClosure, setConfirmClosure] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(monthKeyOf(toDateInputValue()));

  const summary = useMemo(() => getMonthlySummary(state, selectedMonth), [state, selectedMonth]);
  const strategies = useMemo(
    () => buildStrategicRecommendations(state, selectedMonth),
    [state, selectedMonth]
  );

  const closed = isMonthClosed(selectedMonth);
  const closureInfo = state.closedMonths.find(
    (m) => m.monthKey === selectedMonth && isMonthClosedEntry(m)
  );

  return (
    <div className="space-y-6">
      <div
        className="no-scrollbar flex gap-6 overflow-x-auto border-b border-[#E4E2DA]"
        role="tablist"
        aria-label="Bagian Laporan"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'strategi'}
          onClick={() => onTabChange('strategi')}
          className={`whitespace-nowrap shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors ${
            tab === 'strategi'
              ? 'border-[#0F5C4D] text-[#0F5C4D]'
              : 'border-transparent text-[#5A6169] hover:border-[#D3D0C5] hover:text-[#14171A]'
          }`}
        >
          Ringkasan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'rekonsiliasi'}
          onClick={() => onTabChange('rekonsiliasi')}
          className={`whitespace-nowrap shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors ${
            tab === 'rekonsiliasi'
              ? 'border-[#0F5C4D] text-[#0F5C4D]'
              : 'border-transparent text-[#5A6169] hover:border-[#D3D0C5] hover:text-[#14171A]'
          }`}
        >
          Cocokkan Kas
        </button>
      </div>

      {tab === 'strategi' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E2DA] bg-white px-5 py-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
                aria-label="Bulan sebelumnya"
                className="rounded-lg border border-[#D3D0C5] p-2 text-[#14171A] hover:bg-[#F6F6F3]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="min-w-[155px] text-center">
                <p className="text-base font-semibold text-[#14171A]">
                  {formatMonthID(selectedMonth)}
                </p>
                <p className={`text-xs font-medium ${closed ? 'text-[#0F5C4D]' : 'text-[#5F6772]'}`}>
                  {closed
                    ? `Terverifikasi · ${formatDateID(closureInfo?.closedAt || '')}`
                    : 'Belum dikunci'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
                aria-label="Bulan berikutnya"
                className="rounded-lg border border-[#D3D0C5] p-2 text-[#14171A] hover:bg-[#F6F6F3]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {selectedMonth !== monthKeyOf(toDateInputValue()) && (
              <button
                type="button"
                onClick={() => setSelectedMonth(monthKeyOf(toDateInputValue()))}
                className="text-xs font-semibold text-accent underline underline-offset-4"
              >
                {selectedMonth > monthKeyOf(toDateInputValue()) ? 'Bulan mendatang · kembali ke bulan ini' : 'Kembali ke bulan ini'}
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportTransactionsCSV(selectedMonth)}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F6F6F3]"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh Tabel CSV
              </button>
              <button
                type="button"
                onClick={() => setConfirmClosure(true)}
                className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  closed
                    ? 'border border-[#D3D0C5] bg-white text-[#14171A] hover:bg-[#F6F6F3]'
                    : 'border border-[#0F5C4D] bg-white text-[#0F5C4D] hover:bg-[#EDF5F3]'
                }`}
              >
                {closed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {closed ? 'Buka Kunci' : 'Tutup Buku'}
              </button>
            </div>

          </div>
          <p className="px-1 text-xs leading-relaxed text-[#5A6169]">
            Tabel CSV berisi transaksi untuk periode yang sedang dipilih dan dapat dibuka di aplikasi spreadsheet. Format ini bukan file Excel .xlsx.
          </p>

          <ConfirmDialog
            open={confirmClosure}
            title={closed ? 'Buka kunci buku bulan ini?' : 'Tutup buku bulan ini?'}
            description={
              closed
                ? 'Transaksi bulan ini bisa diubah lagi, sehingga angka laporan dapat berubah.'
                : 'Transaksi bulan ini dikunci. Kunci dapat dibuka lagi bila perlu.'
            }
            confirmLabel={closed ? 'Buka Kunci' : 'Tutup Buku'}
            onConfirm={() => {
              toggleMonthClosure(selectedMonth);
              setConfirmClosure(false);
            }}
            onCancel={() => setConfirmClosure(false)}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#E4E2DA] bg-white p-6 lg:col-span-7">
              <div className="flex items-start justify-between border-b border-[#E4E2DA] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#14171A]">
                    Arus Kas Usaha Sederhana
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A6169]">
                    Uang masuk usaha dikurangi uang keluar usaha (di luar modal, prive &amp; pindah saldo)
                  </p>
                </div>
                <InfoHint
                  title="Selisih Kas vs Laba Bersih"
                  description="Angka ini berbasis kas (uang benar-benar masuk dan keluar). Pembelian stok barang belum dipisahkan sebagai HPP (modal barang yang laku terjual), sehingga kas minus saat restok besar tidak otomatis berarti bisnis rugi."
                  align="right"
                />
              </div>

              <div className="mt-4 divide-y divide-[#F0EFE9] text-sm">
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6169]">Total Uang Masuk Usaha</span>
                  <span className="num-tabular font-semibold text-[#157347]">
                    {formatRp(summary.incomeTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6169]">Belanja Stok &amp; Bahan</span>
                  <span className="num-tabular font-medium text-[#14171A]">
                    {formatRp(summary.stockPurchaseExpense)}
                  </span>
                </div>
                {summary.returnTotal > 0 && (
                  <div className="flex items-center justify-between py-3">
                    <span className="text-[#B42318]">Retur &amp; Refund Pelanggan</span>
                    <span className="num-tabular font-medium text-[#B42318]">
                      -{formatRp(summary.returnTotal)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6169]">Biaya Operasional Usaha</span>
                  <span className="num-tabular font-medium text-[#14171A]">
                    {formatRp(summary.operatingExpense)}
                  </span>
                </div>
              </div>

              {summary.cashAdjustment !== 0 && (
                <div className="mt-3 flex items-center justify-between rounded-lg border border-line px-4 py-3 text-sm">
                  <span>Penyesuaian Kas (di luar selisih kas)</span>
                  <span className="num-tabular font-semibold">
                    {summary.cashAdjustment > 0 ? '+' : '-'}{formatRp(Math.abs(summary.cashAdjustment))}
                  </span>
                </div>
              )}

              {(summary.goldSales > 0 || summary.goldCost > 0) && (
                <div className="mt-3 rounded-lg border border-[#E4E2DA] px-4 py-3 text-sm">
                  <p className="font-semibold">Beli/Jual Emas (di luar selisih kas)</p>
                  <p>Dijual {formatRp(summary.goldSales)}, harga beli {formatRp(summary.goldCost)}</p>
                  <p className={`num-tabular font-semibold ${summary.goldProfit < 0 ? 'text-negative' : 'text-positive'}`}>
                    {summary.goldProfit < 0 ? 'Rugi' : 'Laba'} {formatRp(Math.abs(summary.goldProfit))}
                  </p>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between rounded-lg bg-[#F6F6F3] px-4 py-3.5">
                <div>
                  <span className="block text-sm font-semibold text-[#14171A]">
                    {summary.cashSurplus >= 0 ? 'Selisih Kas Usaha (Lebih)' : 'Selisih Kas Usaha (Kurang)'}
                  </span>
                  <span className="text-xs text-[#5F6772]">
                    Berbasis kas keluar-masuk (lihat estimasi HPP di bawah)
                  </span>
                </div>
                <span
                  className={`num-tabular text-xl font-semibold ${
                    summary.cashSurplus >= 0 ? 'text-[#0F5C4D]' : 'text-[#B42318]'
                  }`}
                >
                  {formatRp(summary.cashSurplus)}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between px-1 text-xs text-[#5A6169]">
                <span>Selisih kas di luar belanja stok</span>
                <span className="num-tabular font-semibold text-[#14171A]">
                  {formatRp(summary.operatingCashSurplus)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowBreakdown((v) => !v)}
                aria-expanded={showBreakdown}
                className="mt-4 flex w-full items-center justify-between border-t border-[#E4E2DA] pt-4 text-xs font-semibold text-[#0F5C4D]"
              >
                <span>
                  {showBreakdown
                    ? 'Sembunyikan rincian kategori'
                    : 'Lihat rincian per kategori & arus pribadi'}
                </span>
                {showBreakdown ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showBreakdown && (
                <div className="mt-4 space-y-5 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-[#5A6169]">Rincian Uang Masuk</p>
                    <ul className="mt-2 divide-y divide-[#F0EFE9]">
                      {summary.incomeByCategory.length === 0 ? (
                        <li className="py-2 text-xs text-[#5F6772]">Belum ada data.</li>
                      ) : (
                        summary.incomeByCategory.map((row) => (
                          <li
                            key={row.category}
                            className="flex items-center justify-between py-2 text-xs"
                          >
                            <span>{row.category}</span>
                            <span className="num-tabular font-medium text-[#157347]">
                              {formatRp(row.amount)}
                            </span>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#5A6169]">Rincian Pengeluaran</p>
                    <ul className="mt-2 divide-y divide-[#F0EFE9]">
                      {summary.topExpenses.length === 0 ? (
                        <li className="py-2 text-xs text-[#5F6772]">Belum ada data.</li>
                      ) : (
                        summary.topExpenses.map((row) => (
                          <li
                            key={row.category}
                            className="flex items-center justify-between py-2 text-xs"
                          >
                            <span>
                              {row.category}{' '}
                              <span className="text-[#5F6772]">({row.share}%)</span>
                            </span>
                            <span className="num-tabular font-medium text-[#14171A]">
                              {formatRp(row.amount)}
                            </span>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>

                  <div className="grid gap-2 border-t border-[#E4E2DA] pt-3 text-xs text-[#5A6169] sm:grid-cols-3">
                    <p>
                      Modal:{' '}
                      <strong className="num-tabular text-[#14171A]">
                        {formatRp(summary.capitalAdded)}
                      </strong>
                    </p>
                    <p>
                      Prive:{' '}
                      <strong className="num-tabular text-[#14171A]">
                        {formatRp(summary.privateDrawings)}
                      </strong>
                    </p>
                    <p>
                      Pindah Saldo:{' '}
                      <strong className="num-tabular text-[#14171A]">
                        {formatRp(summary.transfersTotal)}
                      </strong>
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E4E2DA] bg-white p-6 lg:col-span-5">
              <div className="border-b border-[#E4E2DA] pb-4">
                <h2 className="text-base font-semibold text-[#14171A]">Total Harta Bersih Usaha</h2>
                <p className="mt-0.5 text-xs text-[#5A6169]">Harta usaha dikurangi utang</p>
              </div>
              <ul className="mt-3 divide-y divide-[#F0EFE9] text-sm">
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#5A6169]">Uang Siap Pakai</span>
                  <span className="num-tabular font-medium">{formatRp(derived.totalCash)}</span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#5A6169]">Stok (Harga Modal)</span>
                  <span className="num-tabular font-medium">
                    {formatRp(derived.totalInventoryValue)}
                  </span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#5A6169]">Piutang Pelanggan</span>
                  <span className="num-tabular font-medium">
                    {formatRp(derived.totalReceivables)}
                  </span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#5A6169]">Peralatan (Nilai Perolehan)</span>
                  <span className="num-tabular font-medium">
                    {formatRp(derived.totalFixedAssetsValue)}
                  </span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#5A6169]">Emas Disimpan (Harga Beli)</span>
                  <span className="num-tabular font-medium">{formatRp(derived.totalGoldValue)}</span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-[#B42318]">Utang</span>
                  <span className="num-tabular font-medium text-[#B42318]">
                    -{formatRp(derived.totalPayables)}
                  </span>
                </li>
              </ul>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-[#EDF5F3] px-4 py-3.5">
                <span className="text-sm font-semibold text-[#14171A]">Total Bersih</span>
                <span className={`num-tabular text-xl font-semibold ${derived.netWorth < 0 ? 'text-negative' : 'text-accent'}`}>
                  {formatRp(derived.netWorth)}
                </span>
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-[#E4E2DA] bg-white p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#E4E2DA] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#14171A]">
                  Estimasi HPP &amp; Margin Kotor (Terhubung Stok)
                </h2>
                <p className="mt-0.5 text-xs text-[#5A6169]">
                  Dihitung khusus dari penjualan retail yang dihubungkan ke item stok pada{' '}
                  {formatMonthID(selectedMonth)}
                </p>
              </div>
              <InfoHint
                title="Mengapa dipisahkan dari Arus Kas?"
                description="HPP dihitung hanya dari penjualan yang terhubung item stok. Contoh: modal kulakan satu barang Rp 100.000 lalu laku dijual, HPP-nya Rp 100.000. Cara ini memisahkan modal barang yang sudah laku dari stok yang masih di rak."
                align="right"
              />
            </div>

            {summary.linkedSalesIncome > 0 || summary.returnTotal > 0 ? (
              <>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg bg-[#FAF9F6] p-4">
                    <p className="text-xs text-[#5A6169]">Omzet Terhubung Stok</p>
                    <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                      {formatRp(summary.linkedSalesIncome)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] p-4">
                    <p className="text-xs text-[#5A6169]">HPP Tercatat (Modal)</p>
                    <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                      {formatRp(summary.cogsTotal)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#EDF5F3] p-4">
                    <p className="text-xs text-[#0F5C4D]">Laba Kotor Estimasi</p>
                    <p
                      className={`num-tabular mt-1 text-lg font-semibold ${
                        summary.grossProfitLinked >= 0 ? 'text-[#0F5C4D]' : 'text-[#B42318]'
                      }`}
                    >
                      {formatRp(summary.grossProfitLinked)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] p-4">
                    <p className="text-xs text-[#5A6169]">Margin Kotor</p>
                    <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                      {summary.grossMarginPct !== null ? `${summary.grossMarginPct}%` : '—'}
                    </p>
                  </div>
                </div>
                {(summary.linkedSalesIncome < 0 || summary.cogsTotal < 0) && (
                  <p className="mt-3 text-xs text-[#5F6772]">
                    Angka minus karena barang yang diretur bulan ini lebih besar daripada yang terjual bulan ini.
                  </p>
                )}
                {summary.unlinkedRetailCount > 0 && (
                  <p className="mt-3 text-xs text-[#5F6772]">
                    Catatan: masih ada {summary.unlinkedRetailCount} transaksi penjualan retail
                    bulan ini yang belum dihubungkan ke item stok.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-4 text-xs leading-relaxed text-[#5A6169]">
                Belum ada transaksi penjualan yang dihubungkan ke item stok pada bulan ini. Saat
                mencatat Penjualan Retail, buka “Tambah detail: nota, pelanggan, stok” lalu pilih item stok agar stok berkurang
                otomatis dan margin kotor muncul di sini.
              </p>
            )}
          </section>
          <details className="rounded-xl border border-[#E4E2DA] bg-white px-6 py-2">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-[#14171A]">Saran langkah usaha ({strategies.length})</summary>
            <p className="text-xs text-[#5A6169]">Dihitung otomatis dari data {formatMonthID(selectedMonth)}</p>

            <div className="my-4 grid gap-4 md:grid-cols-2">
              {strategies.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-4"
                >
                  <p className="text-xs font-semibold text-[#0F5C4D]">{rec.theme}</p>
                  <h3 className="mt-1 text-sm font-semibold leading-snug text-[#14171A]">
                    {rec.headline}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5A6169]">{rec.action}</p>
                  <p className="mt-2.5 text-xs text-[#5F6772]">Dasar data: {rec.basis}</p>
                </article>
              ))}
            </div>
          </details>

        </div>
      )}

      {tab === 'rekonsiliasi' && <ReconciliationTab />}
    </div>
  );
}
