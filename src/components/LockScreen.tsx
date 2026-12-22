import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useLock } from '../context/LockContext';
import { PIN_MAX_LENGTH } from '../domain/security/pin';

export function LockScreen() {
  const { unlock, lockoutSeconds, wipeEverythingAndReload } = useLock();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState<number>(() => lockoutSeconds());
  const [showForgot, setShowForgot] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setInterval(() => setWait(lockoutSeconds()), 1000);
    return () => window.clearInterval(id);
  }, [wait, lockoutSeconds]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || wait > 0 || !pin) return;
    setBusy(true);
    const result = await unlock(pin);
    setBusy(false);
    if (result.ok) return;
    setPin('');
    if (result.reason === 'terkunci') {
      setWait(result.secondsLeft);
      setMessage('Terlalu banyak percobaan salah. Tunggu sebentar.');
    } else if (result.reason === 'salah') {
      setMessage(`PIN salah. Sisa percobaan sebelum dikunci sementara: ${result.attemptsLeft}.`);
    } else {
      setMessage('PIN tidak ditemukan di perangkat ini.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F6F3] px-5">
      <div className="w-full max-w-sm rounded-2xl border border-[#E4E2DA] bg-white p-6 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F5C4D] text-white">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-center text-xl font-bold tracking-tight text-[#14171A]">Aplikasi Terkunci</h1>
        <p className="mt-1 text-center text-sm text-[#5A6169]">Masukkan PIN untuk membuka pembukuan.</p>

        {!showForgot ? (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label htmlFor="pin-input" className="sr-only">
              PIN
            </label>
            <div className="relative">
              <input
                id="pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={PIN_MAX_LENGTH}
                value={pin}
                disabled={wait > 0}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  setMessage('');
                }}
                placeholder="••••"
                className="num-tabular w-full rounded-xl border border-[#D3D0C5] px-4 py-3.5 pr-14 text-center text-2xl tracking-[0.5em] text-[#14171A] placeholder:text-[#6B7280] disabled:bg-[#F0EFE9]"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                aria-pressed={showPin}
                className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-lg text-[#5A6169] hover:text-[#14171A]"
              >
                {showPin ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {wait > 0 ? (
              <p className="text-center text-sm font-medium text-[#B42318]" role="alert">
                Dikunci sementara. Coba lagi dalam {wait} detik.
              </p>
            ) : message ? (
              <p className="text-center text-sm font-medium text-[#B42318]" role="alert">
                {message}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy || wait > 0 || pin.length === 0}
              className="w-full rounded-xl bg-[#0F5C4D] px-4 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#0B473B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Memeriksa…' : 'Buka'}
            </button>
            <button
              type="button"
              onClick={() => setShowForgot(true)}
              className="w-full py-2 text-sm font-medium text-[#5A6169] underline underline-offset-4"
            >
              Lupa PIN?
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg border border-[#F3B5B0] bg-[#FEF2F2] p-3.5 text-sm leading-relaxed text-[#991B1B]">
              PIN tidak bisa dipulihkan. Satu-satunya cara adalah <strong>menghapus seluruh data di perangkat ini</strong>,
              lalu memulihkan dari file cadangan JSON. Jika Anda tidak punya cadangan, data akan hilang permanen.
            </div>
            <label htmlFor="forgot-confirm" className="block text-sm font-medium text-[#14171A]">
              Ketik <strong>HAPUS</strong> untuk melanjutkan
            </label>
            <input
              id="forgot-confirm"
              type="text"
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full rounded-lg border border-[#D3D0C5] px-3 py-2.5 text-base"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowForgot(false);
                  setConfirmText('');
                }}
                className="flex-1 rounded-lg border border-[#D3D0C5] bg-white px-4 py-3 text-sm font-semibold text-[#14171A]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmText.trim().toUpperCase() !== 'HAPUS'}
                onClick={wipeEverythingAndReload}
                className="flex-1 rounded-lg bg-[#B42318] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                Hapus Semua Data
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
