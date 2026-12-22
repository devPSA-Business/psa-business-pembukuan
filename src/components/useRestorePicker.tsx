import React, { useMemo, useRef, useState } from 'react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useToast } from '../context/ToastContext';
import { BackupReadResult, readBackupText, summarize } from '../domain/bookkeeping/backupPreview';
import { mergeBackups } from '../domain/bookkeeping/merge';
import { formatDateID, toDateInputValue } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { MergePreviewModal } from './MergePreviewModal';

type Pending = Extract<BackupReadResult, { ok: true }>;

export interface RestorePickerOptions {
  /** 'replace' = Timpa Total (bawaan untuk pemulihan darurat), 'merge' = Gabungkan Cadangan (Smart Merge). */
  mode?: 'replace' | 'merge';
}

/** Pilih file cadangan, tampilkan ringkasan/pratinjau selisih, baru terapkan setelah dikonfirmasi. */
export function useRestorePicker(onRestored?: () => void, options: RestorePickerOptions = {}) {
  const mode = options.mode ?? 'replace';
  const { state, recovery, restoreBackup, mergeBackup } = useBookkeeping();
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const handleMergeConfirm = async () => {
    if (!mergeResult || mergeResult.hasErrors || busy) return;
    setBusy(true);
    try {
      const res = await mergeBackup(mergeResult.mergedState);
      if (res.ok) {
        setPending(null);
        onRestored?.();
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
    reader.onload = () => {
      const result = readBackupText(String(reader.result || ''));
      if (result.ok) setPending(result);
      else notify(result.error, 'error');
    };
    reader.onerror = () => notify('File tidak bisa dibaca.', 'error');
    reader.readAsText(file);
  };

  const mergeResult = useMemo(() => {
    if (mode !== 'merge' || !pending) return null;
    return mergeBackups(state, { ...pending.state, usingSampleData: pending.isSample });
  }, [mode, pending, state]);

  const describe = (count: number, last: string | null) =>
    `${count} transaksi${last ? `, terakhir ${formatDateID(last)}` : ''}`;

  let description = '';
  if (mode === 'replace' && pending) {
    const saved = pending.savedAt ? new Date(pending.savedAt) : null;
    const when = saved && !Number.isNaN(saved.getTime()) ? formatDateID(toDateInputValue(saved)) : 'tidak diketahui';
    const current = summarize(state);
    description =
      `Cadangan dibuat: ${when}. Isi cadangan: ${describe(pending.summary.transactions, pending.summary.lastDate)}. ` +
      (recovery
        ? 'Data asli yang rusak tetap disimpan sebagai salinan.'
        : `Data sekarang: ${describe(current.transactions, current.lastDate)}. Seluruh data sekarang akan DIGANTI TOTAL; bisa dikembalikan lewat Pengaturan.`);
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
    </>
  );

  return { openPicker: () => inputRef.current?.click(), picker, confirming: Boolean(pending) };
}
