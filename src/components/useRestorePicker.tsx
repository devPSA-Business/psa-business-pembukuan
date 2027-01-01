import React, { useMemo, useRef, useState } from 'react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useToast } from '../context/ToastContext';
import { BackupReadResult, BackupSummary, readBackupText, summarize } from '../domain/bookkeeping/backupPreview';
import { mergeBackups } from '../domain/bookkeeping/merge';
import { formatDateID, toDateInputValue } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { MergePreviewModal } from './MergePreviewModal';
import { useModalA11y } from '../hooks/useModalA11y';

type Pending = Extract<BackupReadResult, { ok: true }>;

export interface RestorePickerOptions {
  /** 'replace' = Timpa Total (bawaan untuk pemulihan darurat), 'merge' = Gabungkan Cadangan (Smart Merge). */
  mode?: 'replace' | 'merge';
  /** Dipanggil bila pengguna ingin memeriksa stok setelah penggabungan. */
  onOpenStock?: () => void;
  /** Simpan error pada layar pemulihan yang harus tetap terlihat. */
  onError?: (message: string) => void;
}

const STOCK_FOLLOW_UP_CODES = new Set(['stock_corrected', 'multi_device_stock', 'negative_stock']);

/** Pilih file cadangan, tampilkan ringkasan/pratinjau selisih, baru terapkan setelah dikonfirmasi. */
export function useRestorePicker(onRestored?: () => void, options: RestorePickerOptions = {}) {
  const mode = options.mode ?? 'replace';
  const { state, recovery, restoreBackup, mergeBackup } = useBookkeeping();
  const { notify } = useToast();
  const onError = options.onError;
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [followUp, setFollowUp] = useState<Array<{ title: string; detail: string }> | null>(null);

  const dismissFollowUp = () => {
    setFollowUp(null);
    onRestored?.();
  };
  const followUpRef = useModalA11y(Boolean(followUp), dismissFollowUp);

  const openStockFromFollowUp = () => {
    setFollowUp(null);
    if (options.onOpenStock) options.onOpenStock();
    else onRestored?.();
  };

  const handleMergeConfirm = async () => {
    if (!mergeResult || mergeResult.hasErrors || busy) return;
    setBusy(true);
    try {
      const res = await mergeBackup(mergeResult.mergedState);
      if (res.ok) {
        setPending(null);
        const stockWarnings = mergeResult.warnings
          .filter((w) => STOCK_FOLLOW_UP_CODES.has(w.code))
          .map(({ title, detail }) => ({ title, detail }));
        if (stockWarnings.length > 0) {
          setFollowUp(stockWarnings);
        } else {
          onRestored?.();
        }
      } else if (res.error) {
        onError?.(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreConfirm = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const result = await restoreBackup(pending.state);
      if (result.ok) {
        setPending(null);
        onRestored?.();
      } else if (result.error) {
        onError?.(result.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    onError?.('');
    reader.onload = () => {
      const result = readBackupText(String(reader.result || ''));
      if (result.ok) setPending(result);
      else {
        notify(result.error, 'error');
        onError?.(result.error);
      }
    };
    reader.onerror = () => {
      const message = 'File tidak bisa dibaca.';
      notify(message, 'error');
      onError?.(message);
    };
    reader.readAsText(file);
  };

  const mergeResult = useMemo(() => {
    if (mode !== 'merge' || !pending) return null;
    return mergeBackups(state, { ...pending.state, usingSampleData: pending.isSample });
  }, [mode, pending, state]);

  const describe = (summary: BackupSummary) => {
    const parts = [`${summary.transactions} transaksi`];
    if (summary.goldNotes > 0) {
      parts.push(`${summary.goldHeld} emas disimpan`);
      if (summary.goldSales > 0) parts.push(`${summary.goldSales} penjualan emas`);
    }
    if (summary.orders > 0) parts.push(`${summary.orders} pesanan jasa`);
    const last = summary.lastDate ? `, terakhir ${formatDateID(summary.lastDate)}` : '';
    return `${parts.join(', ')}${last}`;
  };

  let description = '';
  if (mode === 'replace' && pending) {
    const saved = pending.savedAt ? new Date(pending.savedAt) : null;
    const when = saved && !Number.isNaN(saved.getTime()) ? formatDateID(toDateInputValue(saved)) : 'tidak diketahui';
    const current = summarize(state);
    description =
      `Cadangan dibuat: ${when}. Isi cadangan: ${describe(pending.summary)}. ` +
      (recovery
        ? 'Data asli yang rusak tetap disimpan sebagai salinan.'
        : `Data sekarang: ${describe(current)}. Seluruh data sekarang akan DIGANTI TOTAL; bisa dikembalikan lewat Pengaturan.`);
  }

  const picker = (
    <>
      <input ref={inputRef} type="file" accept=".json,application/json" onChange={onChange} className="hidden" />
      {mode === 'merge' ? (
        <MergePreviewModal
          open={Boolean(pending && mergeResult)}
          savedAt={pending?.savedAt ?? null}
          result={mergeResult}
          busy={busy}
          onConfirm={() => void handleMergeConfirm()}
          onCancel={() => setPending(null)}
        />
      ) : (
        <ConfirmDialog
          open={Boolean(pending)}
          title="Pulihkan & Timpa Total?"
          description={description}
          confirmLabel="Ya, Timpa Total"
          destructive
          busy={busy}
          onConfirm={() => void handleRestoreConfirm()}
          onCancel={() => setPending(null)}
        />
      )}
      {followUp && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="merge-followup-title"
        >
          <div
            ref={followUpRef}
            tabIndex={-1}
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#E4E2DA] bg-white p-6 shadow-xl outline-none"
          >
            <h3 id="merge-followup-title" className="text-base font-semibold text-[#14171A]">
              Penggabungan selesai — periksa jumlah stok fisik
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6169]">
              Data sudah tersimpan dan salinan Urungkan sudah disiapkan. Ada perubahan stok yang perlu
              dicocokkan dengan barang nyata di toko:
            </p>
            <ul className="mt-3 space-y-2">
              {followUp.map((w, i) => (
                <li key={`${w.title}-${i}`} className="rounded-lg border border-[#F3D19E] bg-[#FEF6E7] p-3 text-xs text-[#92400E]">
                  <p className="font-semibold">{w.title}</p>
                  <p className="mt-1 leading-relaxed">{w.detail}</p>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={dismissFollowUp}
                className="rounded-lg border border-[#D3D0C5] bg-white px-4 py-2 text-sm font-medium text-[#14171A]"
              >
                Nanti
              </button>
              <button
                type="button"
                onClick={openStockFromFollowUp}
                className="rounded-lg bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B473B]"
              >
                Cek Stok Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return { openPicker: () => inputRef.current?.click(), picker, confirming: Boolean(pending || followUp) };
}
