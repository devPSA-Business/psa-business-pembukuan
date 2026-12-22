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
      setToasts((prev) => [...prev.slice(-1), { id, text, tone, action }]);
      // Error global bertahan sampai ditutup manual agar tidak terlewat.
      if (tone === 'error') return;
      const duration = action ? 6000 : 3800;
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    },
    []
  );

  const value = useMemo(
    () => ({ toasts, notify, dismissToast }),
    [toasts, notify, dismissToast]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
