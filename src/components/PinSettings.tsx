import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useLock } from '../context/LockContext';
import { useToast } from '../context/ToastContext';
import { PIN_MAX_LENGTH } from '../domain/security/pin';

/** Pengaturan PIN kunci aplikasi (di dalam Pengaturan). */
export function PinSettings() {
  const { pinEnabled, enablePin, disablePin, lockNow } = useLock();
  const { notify } = useToast();
  const [mode, setMode] = useState<'idle' | 'set' | 'disable'>('idle');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const reset = () => {
    setMode('idle');
    setPin('');
    setConfirm('');
    setError('');
    setShowPin(false);
  };

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH);

  const submitSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== confirm) {
      setError('Kedua PIN tidak sama. Ketik ulang.');
      return;
    }
    setBusy(true);
    const result = await enablePin(pin);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    notify('PIN aktif. Aplikasi akan terkunci otomatis jika ditinggal lebih dari 1 menit.');
    reset();
  };

  const submitDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await disablePin(pin);
    setBusy(false);
    if (result.ok) {
      notify('PIN dimatikan.');
      reset();
      return;
    }
    setPin('');
    if (result.reason === 'terkunci') setError(`Terlalu banyak percobaan. Coba lagi dalam ${result.secondsLeft} detik.`);
    else if (result.reason === 'salah') setError(`PIN salah. Sisa percobaan: ${result.attemptsLeft}.`);
    else setError('PIN tidak ditemukan.');
  };

  const inputCls =
    'num-tabular w-full rounded-lg border border-[#D3D0C5] px-3 py-2.5 pr-14 text-center text-lg tracking-[0.4em] text-[#14171A] placeholder:text-[#6B7280]';

  const renderPinInput = (
    id: string,
    value: string,
    onValueChange: (value: string) => void,
    autoComplete: string
  ) => (
    <div className="relative mt-1">
      <input
        id={id}
        type={showPin ? 'text' : 'password'}
        inputMode="numeric"
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => {
          onValueChange(digits(e.target.value));
          setError('');
        }}
        className={inputCls}
      />
      <button
        type="button"
        onClick={() => setShowPin((v) => !v)}
        aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
        aria-pressed={showPin}
        className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-lg text-[#5A6169] hover:text-[#14171A]"
      >
        {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );

  return (
    <div className="py-5">
      <div className="flex items-center gap-2">
        {pinEnabled ? (
          <ShieldCheck className="h-4 w-4 text-[#0F5C4D]" />
        ) : (
          <Lock className="h-4 w-4 text-[#5A6169]" />
        )}
        <h3 className="text-sm font-semibold text-[#14171A]">Kunci Aplikasi (PIN)</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            pinEnabled ? 'bg-[#EDF5F3] text-[#0F5C4D]' : 'bg-[#F0EFE9] text-[#5A6169]'
          }`}
        >
          {pinEnabled ? 'Aktif' : 'Belum aktif'}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[#5A6169]">
        PIN mencegah orang lain membuka pembukuan di HP ini. Aplikasi terkunci otomatis bila ditinggalkan di latar belakang lebih dari 1 menit. Ini kunci sederhana, <strong>bukan enkripsi</strong>:
        data tetap tersimpan biasa di perangkat. Jika PIN lupa, satu-satunya jalan adalah menghapus data
        perangkat lalu memulihkan dari file cadangan, jadi pastikan cadangan Anda terbaru. Wajib pasang juga kunci layar di HP.
      </p>

      {mode === 'idle' && (
        <div className="mt-3.5 flex flex-wrap gap-2.5">
          {!pinEnabled ? (
            <button
              type="button"
              onClick={() => setMode('set')}
              className="whitespace-nowrap rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B]"
            >
              Atur PIN
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={lockNow}
                className="whitespace-nowrap rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B]"
              >
                Kunci Sekarang
              </button>
              <button
                type="button"
                onClick={() => setMode('disable')}
                className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] hover:bg-[#F6F6F3]"
              >
                Matikan PIN
              </button>
            </>
          )}
        </div>
      )}

      {mode === 'set' && (
        <form onSubmit={submitSet} className="mt-3.5 space-y-3">
          <div>
            <label htmlFor="pin-new" className="block text-xs font-medium text-[#14171A]">
              PIN baru (4 sampai 8 angka)
            </label>
            {renderPinInput('pin-new', pin, setPin, 'new-password')}
          </div>
          <div>
            <label htmlFor="pin-confirm" className="block text-xs font-medium text-[#14171A]">
              Ulangi PIN
            </label>
            {renderPinInput('pin-confirm', confirm, setConfirm, 'new-password')}
          </div>
          {error && (
            <p className="text-sm font-medium text-[#B42318]" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-[#D3D0C5] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] hover:bg-[#F6F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy || pin.length < 4 || confirm.length < 4}
              className="rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Menyimpan…' : 'Aktifkan PIN'}
            </button>
          </div>
        </form>
      )}

      {mode === 'disable' && (
        <form onSubmit={submitDisable} className="mt-3.5 space-y-3">
          <div>
            <label htmlFor="pin-current" className="block text-xs font-medium text-[#14171A]">
              Masukkan PIN saat ini untuk mematikan
            </label>
            {renderPinInput('pin-current', pin, setPin, 'off')}
          </div>
          {error && (
            <p className="text-sm font-medium text-[#B42318]" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-[#D3D0C5] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] hover:bg-[#F6F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy || pin.length < 4}
              className="rounded-lg bg-[#B42318] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Memeriksa…' : 'Matikan PIN'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
