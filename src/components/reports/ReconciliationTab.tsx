import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useBookkeeping } from '../../context/BookkeepingContext';
import {
  formatDateID,
  formatInputDigits,
  formatRp,
  monthKeyOf,
  parseNumericInput,
  toDateInputValue,
} from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

export function ReconciliationTab() {
  const { state, derived, isMonthClosed, reconcileAccount } = useBookkeeping();

  const [recAccountId, setRecAccountId] = useState(state.accounts[0]?.id || '');
  const [recActualInput, setRecActualInput] = useState('');
  const [recReason, setRecReason] = useState('');
  const [recAdjustTx, setRecAdjustTx] = useState(true);

  const [confirmAdjust, setConfirmAdjust] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(8);

  const today = toDateInputValue();
  const monthLocked = isMonthClosed(monthKeyOf(today));
  const selectedAccountBalance = recAccountId ? derived.accountBalances[recAccountId] ?? 0 : 0;
  const hasActualInput = recActualInput.trim().length > 0;
  const actualNumber = parseNumericInput(recActualInput);
  const diff = hasActualInput ? actualNumber - selectedAccountBalance : 0;

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || '-';

  const handleReconcile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recAccountId || !hasActualInput) return;
    // Transaksi penyesuaian mengubah saldo, jadi dikonfirmasi dulu dengan angkanya.
    if (diff !== 0 && recAdjustTx && !monthLocked) {
      setConfirmAdjust(true);
      return;
    }
    saveReconciliation();
  };

  const saveReconciliation = () => {
    const ok = reconcileAccount({
      accountId: recAccountId,
      actualBalance: actualNumber,
      date: today,
      reason: recReason || (diff === 0 ? 'Cocok dengan uang nyata' : 'Penyesuaian selisih fisik'),
      createAdjustmentTx: recAdjustTx,
    });
    if (ok) {
      setRecActualInput('');
      setRecReason('');
    }
  };

  return (
    <section className="rounded-xl border border-[#E4E2DA] bg-white p-6">
      <div className="border-b border-[#E4E2DA] pb-4">
        <h2 className="text-base font-semibold text-[#14171A]">
          Cocokkan Kas
        </h2>
        <p className="mt-0.5 text-xs text-[#5A6169]">
          Cocokkan saldo di aplikasi dengan bukti fisik di laci atau mutasi rekening bank. Selisih
          hanya dikoreksi jika dicatat bersama alasannya.
        </p>
      </div>

      <form onSubmit={handleReconcile} className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div>
            <label htmlFor="rec-account" className="block text-sm font-medium text-[#14171A]">Akun yang Dicek</label>
            <select
              id="rec-account"
              value={recAccountId}
              onChange={(e) => setRecAccountId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2.5 text-sm"
            >
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-[#5A6169]">
              Saldo di aplikasi:{' '}
              <strong className="num-tabular text-[#14171A]">
                {formatRp(selectedAccountBalance)}
              </strong>
            </p>
          </div>

          <div>
            <label htmlFor="rec-actual" className="block text-sm font-medium text-[#14171A]">
              Saldo Nyata yang Dihitung (Rp)
            </label>
            <input
              id="rec-actual"
              type="text"
              inputMode="numeric"
              required
              placeholder="0"
              value={recActualInput}
              onChange={(e) => setRecActualInput(formatInputDigits(e.target.value))}
              className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2.5 text-base font-semibold"
            />
          </div>

          {hasActualInput && (
            <div
              className={`rounded-lg px-4 py-3 text-xs font-semibold ${
                diff === 0 ? 'bg-[#EDF5F3] text-[#0F5C4D]' : 'bg-[#FEF6E7] text-[#92400E]'
              }`}
            >
              {diff === 0
                ? 'Saldo cocok! Tidak ada selisih.'
                : `Selisih ${diff > 0 ? 'lebih' : 'kurang'} ${formatRp(Math.abs(diff))}.`}
            </div>
          )}

          {monthLocked && diff !== 0 && recAdjustTx && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F3B5B0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Bulan berjalan sedang dikunci. Matikan centang penyesuaian otomatis atau buka kunci
                bulan terlebih dahulu.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="rec-reason" className="block text-sm font-medium text-[#14171A]">Catatan / Bukti</label>
            <input
              id="rec-reason"
              type="text"
              placeholder="Mis. Cek rutin akhir minggu / mutasi BCA"
              value={recReason}
              onChange={(e) => setRecReason(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
            />
          </div>

          {hasActualInput && diff !== 0 && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#5A6169]">
              <input
                type="checkbox"
                checked={recAdjustTx}
                onChange={(e) => setRecAdjustTx(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0F5C4D]"
              />
              Buat transaksi penyesuaian otomatis agar saldo aplikasi sama dengan uang nyata
            </label>
          )}

          <div>
            <p className="mb-2 text-xs text-ink-muted">Dicatat tanggal {formatDateID(today)}.</p>
            <button
              type="submit"
              className="rounded-lg bg-[#0F5C4D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B473B]"
            >
              Simpan Verifikasi
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 lg:border-l lg:border-[#E4E2DA] lg:pl-6">
          <h3 className="text-sm font-semibold text-[#14171A]">Riwayat Verifikasi</h3>
          {state.reconciliations.length === 0 ? (
            <p className="mt-3 text-xs text-[#5A6169]">Belum ada pemeriksaan tersimpan.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#F0EFE9] text-xs">
              {state.reconciliations.slice(0, historyLimit).map((log) => (
                <li key={log.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#14171A]">
                      {accountName(log.accountId)}
                    </span>
                    <span
                      className={`num-tabular font-semibold ${
                        log.difference === 0 ? 'text-[#157347]' : 'text-[#B45309]'
                      }`}
                    >
                      {log.difference === 0
                        ? 'Cocok'
                        : `Selisih ${log.difference > 0 ? '+' : '-'}${formatRp(Math.abs(log.difference))}`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#5A6169]">
                    <span className="num-tabular">{formatDateID(log.date)}</span> · Tercatat{' '}
                    <span className="num-tabular">{formatRp(log.recordedBalance)}</span> → Nyata{' '}
                    <span className="num-tabular">{formatRp(log.actualBalance)}</span> · {log.reason}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {state.reconciliations.length > historyLimit && (
            <button
              type="button"
              onClick={() => setHistoryLimit(historyLimit + 8)}
              className="mt-2 min-h-11 w-full text-sm font-semibold text-accent"
            >
              Muat lagi ({state.reconciliations.length - historyLimit} tersisa)
            </button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmAdjust}
        title="Simpan dan sesuaikan saldo?"
        description={`${accountName(recAccountId)}: saldo aplikasi ${formatRp(selectedAccountBalance)}, saldo nyata ${formatRp(actualNumber)}. Akan dibuat transaksi penyesuaian ${diff > 0 ? 'uang masuk' : 'uang keluar'} ${formatRp(Math.abs(diff))}.`}
        confirmLabel="Ya, sesuaikan"
        cancelLabel="Periksa lagi"
        onCancel={() => setConfirmAdjust(false)}
        onConfirm={() => {
          setConfirmAdjust(false);
          saveReconciliation();
        }}
      />
    </section>
  );
}
