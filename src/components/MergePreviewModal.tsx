import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { MergeResult } from '../domain/bookkeeping/merge';
import { useModalA11y } from '../hooks/useModalA11y';
import { formatDateID, toDateInputValue } from '../utils/format';

interface MergePreviewModalProps {
  open: boolean;
  savedAt: string | null;
  result: MergeResult | null;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function MergePreviewModal({
  open,
  savedAt,
  result,
  busy = false,
  onConfirm,
  onCancel,
}: MergePreviewModalProps) {
  const [ackClockSkew, setAckClockSkew] = useState(false);
  const panelRef = useModalA11y(open, () => {
    if (busy) return;
    setAckClockSkew(false);
    onCancel();
  });

  if (!open || !result) return null;

  const { summary, warnings, hasErrors, hasClockSkew } = result;
  const saved = savedAt ? new Date(savedAt) : null;
  const when =
    saved && !Number.isNaN(saved.getTime())
      ? formatDateID(toDateInputValue(saved))
      : 'tidak diketahui';

  const masterNew =
    summary.newInventory + summary.newAssets + summary.newContacts + summary.newOrders + summary.newAccounts;
  const masterUpdated =
    summary.updatedInventory +
    summary.updatedAssets +
    summary.updatedContacts +
    summary.updatedOrders +
    summary.updatedAccounts +
    summary.updatedDebts +
    summary.updatedTransactions +
    summary.updatedClosedMonths;

  const totalChanges =
    summary.newTransactions +
    summary.newPayments +
    summary.newStockMovements +
    summary.newDebts +
    summary.newReconciliations +
    summary.newGoldItems +
    summary.newGoldSales +
    summary.syncedVoids +
    masterNew +
    masterUpdated;

  const confirmDisabled = busy || hasErrors || (hasClockSkew && !ackClockSkew);

  const handleClose = () => {
    if (busy) return;
    setAckClockSkew(false);
    onCancel();
  };

  const handleConfirm = () => {
    if (confirmDisabled) return;
    setAckClockSkew(false);
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#14171A]/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="merge-preview-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#E4E2DA] bg-white shadow-2xl outline-none sm:rounded-xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E4E2DA] px-6 py-4">
          <div>
            <h3 id="merge-preview-title" className="text-base font-semibold text-[#14171A]">
              Pratinjau Gabungkan Cadangan
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              File dibuat: {when} · Tidak menimpa transaksi atau pembayaran lokal.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup pratinjau"
            className="rounded-md p-1 text-[#5A6169] hover:bg-[#F0EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {totalChanges === 0 ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#D9E6E2] bg-[#EDF5F3] p-3.5 text-xs text-[#1E3B35]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C4D]" />
              <span>
                Data pada file ini sudah sama dengan perangkat ini. Tidak ada perubahan baru yang
                perlu digabungkan.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Transaksi baru</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  +{summary.newTransactions}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Cicilan / bayar</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  +{summary.newPayments}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Catatan stok</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  +{summary.newStockMovements}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Tagihan baru</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  +{summary.newDebts}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Data baru</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  +{masterNew}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4E2DA] bg-[#FAF9F6] p-3">
                <p className="text-xs text-[#5A6169]">Diubah/batal</p>
                <p className="num-tabular mt-1 text-lg font-semibold text-[#14171A]">
                  {masterUpdated + summary.syncedVoids}
                </p>
              </div>
            </div>
          )}

          {summary.newGoldItems + summary.newGoldSales > 0 && (
            <p className="text-xs text-slate-600">
              Beli/jual emas: <strong>+{summary.newGoldItems}</strong> barang,{' '}
              <strong>+{summary.newGoldSales}</strong> penjualan.
            </p>
          )}
          {summary.newReconciliations > 0 && (
            <p className="text-xs text-[#5A6169]">
              Termasuk <strong>+{summary.newReconciliations}</strong> catatan verifikasi / cek saldo.
            </p>
          )}

          {warnings.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#14171A]">
                Catatan &amp; Peringatan ({warnings.length})
              </p>
              <ul className="space-y-2">
                {warnings.map((w, idx) => {
                  const isErr = w.severity === 'error';
                  const isWarn = w.severity === 'warning';
                  return (
                    <li
                      key={`${w.code}-${idx}`}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed ${
                        isErr
                          ? 'border-[#F3B5B0] bg-[#FEF2F2] text-[#991B1B]'
                          : isWarn
                            ? 'border-[#F3D19E] bg-[#FEF6E7] text-[#92400E]'
                            : 'border-[#E4E2DA] bg-[#FAF9F6] text-[#5A6169]'
                      }`}
                    >
                      {isErr ? (
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : isWarn ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold">{w.title}</p>
                        <p className="mt-0.5">{w.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {hasClockSkew && !hasErrors && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#F3D19E] bg-[#FEF6E7] p-3 text-xs text-[#92400E]">
              <input
                type="checkbox"
                checked={ackClockSkew}
                onChange={(e) => setAckClockSkew(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D3D0C5]"
              />
              <span>
                Saya sudah memeriksa jam kedua perangkat dan tetap ingin melanjutkan penggabungan.
              </span>
            </label>
          )}

          {hasErrors ? (
            <p className="text-xs font-medium text-[#B42318]">
              Penggabungan diblokir. Lihat catatan berwarna merah di atas.
            </p>
          ) : (
            <p className="text-xs text-[#5F6772]">
              Salinan buku saat ini disimpan otomatis sebelum digabung sehingga Anda tetap bisa
              memakai tombol <strong>Kembalikan data sebelum pemulihan</strong>.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[#E4E2DA] px-6 py-4">
          {warnings.length > 0 && (
            <p className="w-full text-xs font-medium text-warning-ink">
              Ada {warnings.length} catatan &amp; peringatan. Baca dulu sebelum menerapkan.
            </p>
          )}
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-4 py-2 text-sm font-medium text-[#14171A] hover:bg-[#F6F6F3] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirmDisabled}
            className="whitespace-nowrap rounded-lg bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B473B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy ? 'Menyimpan...' : 'Terapkan Penggabungan'}
          </button>
        </div>
      </div>
    </div>
  );
}
