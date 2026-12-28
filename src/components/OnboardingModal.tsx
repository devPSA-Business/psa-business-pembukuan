import React, { useState } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useModalA11y } from '../hooks/useModalA11y';
import { formatInputDigits, parseNumericInput } from '../utils/format';

export function OnboardingModal() {
  const { isFirstRun, completeOnboarding } = useBookkeeping();
  const [mode, setMode] = useState<'empty' | 'sample'>('empty');
  const [businessName, setBusinessName] = useState('PSA-Business');
  const [tunaiInput, setTunaiInput] = useState('');
  const [bankInput, setBankInput] = useState('');
  const [ewalletInput, setEwalletInput] = useState('');

  // Jangan izinkan Escape/Back menutup onboarding diam-diam karena bisa menyimpan data contoh tanpa pilihan eksplisit.
  const modalRef = useModalA11y(isFirstRun, () => {}, { closeOnBack: false });

  if (!isFirstRun) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    completeOnboarding({
      mode,
      businessName,
      openingBalances:
        mode === 'empty'
          ? {
              tunai: parseNumericInput(tunaiInput),
              bank: parseNumericInput(bankInput),
              ewallet: parseNumericInput(ewalletInput),
            }
          : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171A]/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E4E2DA] bg-white p-6 shadow-2xl outline-none sm:rounded-xl"
      >
        <h2 id="onboarding-title" className="text-xl font-bold tracking-tight text-[#14171A]">
          Selamat datang di PSA-Business
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5A6169]">
          Pembukuan sederhana untuk retail &amp; jasa perawatan perhiasan. Semua catatan tersimpan
          otomatis di perangkat ini — pastikan mengunduh cadangan JSON secara berkala.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label htmlFor="onb-biz-name" className="block text-xs font-semibold text-[#14171A]">
              Nama Usaha
            </label>
            <input
              id="onb-biz-name"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Mis. Galeri Perak Sari"
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm text-[#14171A]"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-[#14171A]">Pilih Cara Mulai</p>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('empty')}
                aria-pressed={mode === 'empty'}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  mode === 'empty'
                    ? 'border-[#0F5C4D] bg-[#EDF5F3]'
                    : 'border-[#E4E2DA] bg-white hover:bg-[#FAF9F6]'
                }`}
              >
                <BookOpen className="h-4 w-4 text-[#0F5C4D]" />
                <p className="mt-2 text-sm font-semibold text-[#14171A]">Mulai Buku Kosong</p>
                <p className="mt-0.5 text-xs text-[#5A6169]">Langsung catat data usaha asli Anda.</p>
              </button>

              <button
                type="button"
                onClick={() => setMode('sample')}
                aria-pressed={mode === 'sample'}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  mode === 'sample'
                    ? 'border-[#0F5C4D] bg-[#EDF5F3]'
                    : 'border-[#E4E2DA] bg-white hover:bg-[#FAF9F6]'
                }`}
              >
                <Sparkles className="h-4 w-4 text-[#0F5C4D]" />
                <p className="mt-2 text-sm font-semibold text-[#14171A]">Coba Data Contoh</p>
                <p className="mt-0.5 text-xs text-[#5A6169]">Lihat simulasi dulu. Ganti ke buku kosong sebelum mencatat transaksi asli.</p>
              </button>
            </div>
          </div>

          {mode === 'empty' && (
            <div className="space-y-3 border-t border-[#E4E2DA] pt-4">
              <p className="text-xs font-semibold text-[#14171A]">
                Saldo Awal Saat Ini <span className="font-normal text-[#5F6772]">(opsional, boleh diisi nanti)</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="onb-tunai" className="block text-xs text-[#5A6169]">
                    Laci Tunai (Rp)
                  </label>
                  <input
                    id="onb-tunai"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={tunaiInput}
                    onChange={(e) => setTunaiInput(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1 w-full rounded-lg border border-[#D3D0C5] px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="onb-bank" className="block text-xs text-[#5A6169]">
                    Rekening Bank (Rp)
                  </label>
                  <input
                    id="onb-bank"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={bankInput}
                    onChange={(e) => setBankInput(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1 w-full rounded-lg border border-[#D3D0C5] px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="onb-qris" className="block text-xs text-[#5A6169]">
                    QRIS / E-Wallet (Rp)
                  </label>
                  <input
                    id="onb-qris"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={ewalletInput}
                    onChange={(e) => setEwalletInput(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1 w-full rounded-lg border border-[#D3D0C5] px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F5C4D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B473B] sm:w-auto"
            >
              {mode === 'empty' ? 'Mulai Gunakan' : 'Jelajahi Data Contoh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
