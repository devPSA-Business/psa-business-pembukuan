import React, { useRef, useState } from 'react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useToast } from '../context/ToastContext';
import { BackupReadResult, readBackupText, summarize } from '../domain/bookkeeping/backupPreview';
import { formatDateID, toDateInputValue } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

type Pending = Extract<BackupReadResult, { ok: true }>;

/** Pilih file cadangan, tampilkan ringkasannya, baru pulihkan setelah dikonfirmasi. */
export function useRestorePicker(onRestored?: () => void) {
  const { state, recovery, restoreBackup } = useBookkeeping();
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);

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

  const describe = (count: number, last: string | null) =>
    `${count} transaksi${last ? `, terakhir ${formatDateID(last)}` : ''}`;

  let description = '';
  if (pending) {
    const saved = pending.savedAt ? new Date(pending.savedAt) : null;
    const when = saved && !Number.isNaN(saved.getTime()) ? formatDateID(toDateInputValue(saved)) : 'tidak diketahui';
    const current = summarize(state);
    description =
      `Cadangan dibuat: ${when}. Isi cadangan: ${describe(pending.summary.transactions, pending.summary.lastDate)}. ` +
      (recovery
        ? 'Data asli yang rusak tetap disimpan sebagai salinan.'
        : `Data sekarang: ${describe(current.transactions, current.lastDate)}. Seluruh data sekarang akan diganti; bisa dikembalikan lewat Pengaturan.`);
  }

  const picker = (
    <>
      <input ref={inputRef} type="file" accept=".json,application/json" onChange={onChange} className="hidden" />
      <ConfirmDialog
        open={Boolean(pending)}
        title="Pulihkan cadangan ini?"
        description={description}
        confirmLabel="Ya, Pulihkan"
        destructive
        onConfirm={() => {
          if (!pending) return;
          const result = restoreBackup(pending.state);
          setPending(null);
          if (result.ok) onRestored?.();
        }}
        onCancel={() => setPending(null)}
      />
    </>
  );

  return { openPicker: () => inputRef.current?.click(), picker, confirming: Boolean(pending) };
}
