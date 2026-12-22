import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  VerifyResult,
  hasPin,
  lockoutSecondsLeft,
  removePin,
  setPin as storePin,
  verifyPin,
} from '../domain/security/pin';
import { wipeAllLocalData } from '../domain/bookkeeping/storage';

/** Aplikasi terkunci lagi bila ditinggalkan (layar mati / pindah aplikasi) selama ini. */
export const AUTO_LOCK_AFTER_MS = 60_000;

interface LockContextValue {
  pinEnabled: boolean;
  locked: boolean;
  lockNow: () => void;
  unlock: (pin: string) => Promise<VerifyResult>;
  enablePin: (pin: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Mematikan PIN. Wajib memasukkan PIN saat ini. */
  disablePin: (currentPin: string) => Promise<VerifyResult>;
  /** Lupa PIN: menghapus seluruh data perangkat lalu memuat ulang. */
  wipeEverythingAndReload: () => void;
  lockoutSeconds: () => number;
}

const LockContext = createContext<LockContextValue | null>(null);

export function LockProvider({ children }: { children: React.ReactNode }) {
  const [pinEnabled, setPinEnabled] = useState<boolean>(() => hasPin());
  const [locked, setLocked] = useState<boolean>(() => hasPin());
  const hiddenAtRef = useRef<number | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      const hiddenAt = hiddenAtRef.current;
      hiddenAtRef.current = null;
      if (hiddenAt !== null && hasPin() && Date.now() - hiddenAt >= AUTO_LOCK_AFTER_MS) {
        setLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const lockNow = useCallback(() => {
    if (hasPin()) setLocked(true);
  }, []);

  const unlock = useCallback(async (pin: string) => {
    const result = await verifyPin(pin);
    if (result.ok) setLocked(false);
    return result;
  }, []);

  const enablePin = useCallback(async (pin: string) => {
    const result = await storePin(pin);
    if (result.ok) setPinEnabled(true);
    return result;
  }, []);

  const disablePin = useCallback(async (currentPin: string) => {
    const result = await verifyPin(currentPin);
    if (result.ok) {
      removePin();
      setPinEnabled(false);
      setLocked(false);
    }
    return result;
  }, []);

  const wipeEverythingAndReload = useCallback(() => {
    // wipeAllLocalData menunggu antrean dan penghapusan IndexedDB (atau memasang penanda hapus tertunda).
    void wipeAllLocalData().then(
      () => window.location.reload(),
      () => window.location.reload()
    );
  }, []);

  const lockoutSeconds = useCallback(() => lockoutSecondsLeft(), []);

  const value = useMemo<LockContextValue>(
    () => ({ pinEnabled, locked, lockNow, unlock, enablePin, disablePin, wipeEverythingAndReload, lockoutSeconds }),
    [pinEnabled, locked, lockNow, unlock, enablePin, disablePin, wipeEverythingAndReload, lockoutSeconds]
  );

  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error('useLock harus dipakai di dalam LockProvider');
  return ctx;
}
