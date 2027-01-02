// @vitest-environment jsdom
// Gagal simpan: notifikasi sukses ditarik, dan ada cara mencoba lagi tanpa mencatat ulang.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../../domain/bookkeeping/storage';
import { BookkeepingProvider, useBookkeeping } from '../BookkeepingContext';
import { ToastProvider, useToast } from '../ToastContext';

let api: ReturnType<typeof useBookkeeping>;
let toasts: ReturnType<typeof useToast>['toasts'] = [];
function Probe() {
  api = useBookkeeping();
  toasts = useToast().toasts;
  return null;
}

describe('gagal menyimpan', () => {
  it('menarik pesan sukses, lalu "Coba simpan lagi" menyimpan tanpa menggandakan', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => root.render(<ToastProvider><BookkeepingProvider><Probe /></BookkeepingProvider></ToastProvider>));
    await act(async () => api.dismissOnboarding());

    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('penuh', 'QuotaExceededError');
    });
    await act(async () => { api.updateBusinessName('Toko Uji'); });

    expect(toasts.filter((t) => t.tone === 'success')).toEqual([]);
    const error = toasts.find((t) => t.action?.label === 'Coba simpan lagi');
    expect(error?.tone).toBe('error');

    full.mockRestore();
    await act(async () => error!.action!.onClick());

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).state.businessName).toBe('Toko Uji');
    expect(toasts.some((t) => t.tone === 'error')).toBe(false);
    act(() => root.unmount());
  });
});
