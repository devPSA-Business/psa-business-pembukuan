import { describe, expect, it } from 'vitest';
import {
  KeyValueStore,
  MAX_FREE_ATTEMPTS,
  hasPin,
  lockoutSecondsLeft,
  removePin,
  setPin,
  validatePinFormat,
  verifyPin,
} from '../pin';

function memoryStore(): KeyValueStore & { dump: () => Record<string, string> } {
  const data = new Map<string, string>();
  return {
    getItem: (k) => (data.has(k) ? (data.get(k) as string) : null),
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    dump: () => Object.fromEntries(data),
  };
}

describe('validatePinFormat', () => {
  it('menolak non-angka, terlalu pendek, terlalu panjang, dan angka sama semua', () => {
    expect(validatePinFormat('12a4')).toMatch(/angka/);
    expect(validatePinFormat('123')).toMatch(/minimal/);
    expect(validatePinFormat('123456789')).toMatch(/maksimal/);
    expect(validatePinFormat('1111')).toMatch(/mudah ditebak/);
    expect(validatePinFormat('')).not.toBeNull();
  });
  it('menerima PIN 4-8 angka yang wajar', () => {
    expect(validatePinFormat('2580')).toBeNull();
    expect(validatePinFormat('13572468')).toBeNull();
  });
});

describe('setPin / verifyPin', () => {
  it('tidak menyimpan PIN polos dan bisa diverifikasi', async () => {
    const store = memoryStore();
    expect(hasPin(store)).toBe(false);
    expect((await setPin('2580', store)).ok).toBe(true);
    expect(hasPin(store)).toBe(true);
    expect(JSON.stringify(store.dump())).not.toContain('2580');
    expect((await verifyPin('2580', Date.now(), store)).ok).toBe(true);
  });

  it('menolak PIN salah dan menghitung sisa percobaan', async () => {
    const store = memoryStore();
    await setPin('2580', store);
    const r = await verifyPin('0000', Date.now(), store);
    expect(r).toEqual({ ok: false, reason: 'salah', attemptsLeft: MAX_FREE_ATTEMPTS - 1 });
  });

  it('mengunci sementara setelah salah berulang, lalu pulih setelah waktu lewat', async () => {
    const store = memoryStore();
    await setPin('2580', store);
    const t0 = 1_000_000;
    let last;
    for (let i = 0; i < MAX_FREE_ATTEMPTS; i++) last = await verifyPin('0000', t0, store);
    expect(last).toMatchObject({ ok: false, reason: 'terkunci' });
    // PIN benar pun ditolak selama terkunci
    expect(await verifyPin('2580', t0 + 5_000, store)).toMatchObject({ ok: false, reason: 'terkunci' });
    expect(lockoutSecondsLeft(t0 + 5_000, store)).toBeGreaterThan(0);
    // Setelah 31 detik bisa mencoba lagi
    expect((await verifyPin('2580', t0 + 31_000, store)).ok).toBe(true);
    expect(lockoutSecondsLeft(t0 + 31_000, store)).toBe(0);
  });

  it('removePin menghapus PIN dan catatan percobaan', async () => {
    const store = memoryStore();
    await setPin('2580', store);
    await verifyPin('0000', Date.now(), store);
    removePin(store);
    expect(hasPin(store)).toBe(false);
    expect(store.dump()).toEqual({});
    expect(await verifyPin('2580', Date.now(), store)).toEqual({ ok: false, reason: 'tidak_ada_pin' });
  });
});
