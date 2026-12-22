import { useEffect, useState } from 'react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useToast } from '../context/ToastContext';
import { downloadFile, toDateInputValue } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { useRestorePicker } from './useRestorePicker';

const PRIMARY = 'w-full rounded-lg bg-[#0F5C4D] px-4 py-3 text-sm font-semibold text-white';
const SECONDARY = 'w-full rounded-lg border border-[#D3D0C5] bg-white px-4 py-3 text-sm font-medium text-[#14171A]';

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F6F3] p-4 text-[#14171A]">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-[#E4E2DA] bg-white p-6" role="alert">
        <h1 className="text-lg font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Buku diubah di tab lain: tidak ada isian yang boleh diterima sampai dimuat ulang. */
export function ReloadScreen() {
  return (
    <Screen title="Buku ini dibuka di tempat lain">
      <p className="text-sm leading-relaxed text-[#5A6169]">
        Ada perubahan dari tab atau jendela lain. Muat ulang agar memakai data terbaru.
      </p>
      <button type="button" onClick={() => window.location.reload()} className={PRIMARY}>
        Muat Ulang
      </button>
    </Screen>
  );
}

export function RecoveryScreen() {
  const { recovery, startEmptyFromRecovery } = useBookkeeping();
  const { toasts, notify } = useToast();
  const restore = useRestorePicker();
  const [downloaded, setDownloaded] = useState(false);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [startingEmpty, setStartingEmpty] = useState(false);
  // Error pemulihan harus tetap terlihat walau toast sudah hilang (layar ini darurat).
  const [errorText, setErrorText] = useState<string | null>(null);
  const raw = recovery?.raw;

  useEffect(() => {
    const latestError = [...toasts].reverse().find((t) => t.tone === 'error');
    if (latestError) setErrorText(latestError.text);
  }, [toasts]);

  return (
    <Screen title="Data tidak bisa dibaca">
      <p className="text-sm leading-relaxed text-[#5A6169]">
        {recovery?.reason} Data asli <strong>tidak diubah</strong>. Jangan hapus data browser.
      </p>
      {errorText && (
        <div
          className="flex items-start justify-between gap-3 rounded-lg border border-[#F3B5B0] bg-[#FEF2F2] px-3 py-2.5 text-sm text-[#991B1B]"
          role="alert"
        >
          <span className="min-w-0 flex-1 leading-relaxed">{errorText}</span>
          <button
            type="button"
            onClick={() => setErrorText(null)}
            className="btn-inline shrink-0 font-semibold underline underline-offset-2 hover:text-[#7F1D1D]"
          >
            Tutup
          </button>
        </div>
      )}
      {raw ? (
        <>
          <button
            type="button"
            className={PRIMARY}
            onClick={() => {
              downloadFile(raw, `psa-business-data-asli-${toDateInputValue()}.json`, 'application/json');
              setDownloaded(true);
            }}
          >
            Unduh data asli
          </button>
          <button type="button" className={SECONDARY} onClick={restore.openPicker}>
            Pulihkan cadangan
          </button>
          <button
            type="button"
            className={`${SECONDARY} disabled:opacity-45`}
            disabled={!downloaded}
            onClick={() => setConfirmEmpty(true)}
          >
            Mulai buku kosong (setelah data asli diunduh)
          </button>
        </>
      ) : (
        <button type="button" className={PRIMARY} onClick={() => window.location.reload()}>
          Coba muat ulang
        </button>
      )}
      {restore.picker}
      <ConfirmDialog
        open={confirmEmpty}
        title="Mulai buku kosong?"
        description="Pastikan file data asli benar-benar ada di folder Unduhan. Buku akan dimulai dari nol."
        confirmLabel="Ya, Mulai Kosong"
        destructive
        busy={startingEmpty}
        onConfirm={() => {
          setStartingEmpty(true);
          void startEmptyFromRecovery(downloaded)
            .then((result) => {
              if (result.ok) setConfirmEmpty(false);
              else if (result.error) notify(result.error, 'error');
            })
            .finally(() => setStartingEmpty(false));
        }}
        onCancel={() => setConfirmEmpty(false)}
      />
    </Screen>
  );
}
