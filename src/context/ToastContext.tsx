import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { generateId } from '../utils/format';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'warning' | 'error';
  action?: ToastAction;
}

interface ToastContextValue {
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone'], action?: ToastAction) => void;
  dismissToast: (id: string) => void;
  /** Buang error yang sudah usang, mis. setelah pemulihan data berhasil. */
  clearErrors: () => void;
  /** Tarik pesan sukses yang ternyata belum benar, mis. penyimpanan gagal. */
  clearSuccess: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success', action?: ToastAction) => {
      const id = generateId('toast');
      setToasts((prev) => {
        const next = [...prev, { id, text, tone, action }];
        // Maksimal dua: buang yang bukan error lebih dulu agar error tidak tergusur.
        while (next.length > 2) {
          const i = next.findIndex((t) => t.tone !== 'error');
          next.splice(i >= 0 && i < next.length - 1 ? i : 0, 1);
        }
        return next;
      });
      // Error global bertahan sampai ditutup manual agar tidak terlewat.
      if (tone === 'error') return;
      // Sukses dipersingkat agar tidak lama menutupi angka; peringatan tetap sempat dibaca.
      const duration = action ? 10000 : tone === 'success' ? 2500 : 3800;
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    },
    []
  );

  // Error tidak punya timer, jadi cukup dibuang dari daftar.
  const clearErrors = useCallback(() => {
    setToasts((prev) => prev.filter((t) => t.tone !== 'error'));
  }, []);

  const clearSuccess = useCallback(() => {
    setToasts((prev) => prev.filter((t) => t.tone !== 'success'));
  }, []);

  const value = useMemo(
    () => ({ toasts, notify, dismissToast, clearErrors, clearSuccess }),
    [toasts, notify, dismissToast, clearErrors, clearSuccess]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
