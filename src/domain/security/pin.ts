/**
 * PIN kunci aplikasi.
 *
 * Penting dipahami: PIN ini mencegah orang lain membuka aplikasi di perangkat ini,
 * tetapi BUKAN enkripsi. Data pembukuan tetap tersimpan biasa di penyimpanan browser.
 * PIN tidak pernah disimpan polos: yang tersimpan hanya hasil hash PBKDF2 + garam acak.
 */

import { storageKey } from '../../utils/namespace';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const PIN_KEY = storageKey('pin_v1');
export const PIN_ATTEMPTS_KEY = storageKey('pin_attempts_v1');

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;
export const MAX_FREE_ATTEMPTS = 5;
const PBKDF2_ITERATIONS = 150_000;

interface StoredPin {
  v: 1;
  salt: string; // base64
  hash: string; // base64
  iterations: number;
  createdAt: string;
}

interface AttemptState {
  failures: number;
  lockedUntil: number; // epoch ms, 0 = tidak terkunci
}

function defaultStore(): KeyValueStore {
  return localStorage;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function validatePinFormat(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'PIN hanya boleh berisi angka.';
  if (pin.length < PIN_MIN_LENGTH) return `PIN minimal ${PIN_MIN_LENGTH} angka.`;
  if (pin.length > PIN_MAX_LENGTH) return `PIN maksimal ${PIN_MAX_LENGTH} angka.`;
  if (/^(\d)\1+$/.test(pin)) return 'PIN terlalu mudah ditebak (angka sama semua).';
  return null;
}

export function hasPin(store: KeyValueStore = defaultStore()): boolean {
  try {
    return store.getItem(PIN_KEY) !== null;
  } catch {
    return false;
  }
}

function readAttempts(store: KeyValueStore): AttemptState {
  try {
    const raw = store.getItem(PIN_ATTEMPTS_KEY);
    if (!raw) return { failures: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<AttemptState>;
    return {
      failures: Number.isFinite(parsed.failures) ? Number(parsed.failures) : 0,
      lockedUntil: Number.isFinite(parsed.lockedUntil) ? Number(parsed.lockedUntil) : 0,
    };
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
}

function writeAttempts(store: KeyValueStore, state: AttemptState): void {
  try {
    if (state.failures === 0 && state.lockedUntil === 0) store.removeItem(PIN_ATTEMPTS_KEY);
    else store.setItem(PIN_ATTEMPTS_KEY, JSON.stringify(state));
  } catch {
    // Tanpa penyimpanan, pembatasan percobaan tidak bisa diingat. PIN tetap diperiksa.
  }
}

/** Sisa detik penguncian akibat salah PIN berulang (0 jika tidak terkunci). */
export function lockoutSecondsLeft(now: number = Date.now(), store: KeyValueStore = defaultStore()): number {
  const { lockedUntil } = readAttempts(store);
  return lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0;
}

export async function setPin(pin: string, store: KeyValueStore = defaultStore()): Promise<{ ok: true } | { ok: false; error: string }> {
  const formatError = validatePinFormat(pin);
  if (formatError) return { ok: false, error: formatError };
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(pin, salt, PBKDF2_ITERATIONS);
    const record: StoredPin = {
      v: 1,
      salt: toBase64(salt),
      hash: toBase64(hash),
      iterations: PBKDF2_ITERATIONS,
      createdAt: new Date().toISOString(),
    };
    store.setItem(PIN_KEY, JSON.stringify(record));
    writeAttempts(store, { failures: 0, lockedUntil: 0 });
    return { ok: true };
  } catch {
    return { ok: false, error: 'PIN gagal disimpan di perangkat ini.' };
  }
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: 'salah'; attemptsLeft: number }
  | { ok: false; reason: 'terkunci'; secondsLeft: number }
  | { ok: false; reason: 'tidak_ada_pin' };

export async function verifyPin(
  pin: string,
  now: number = Date.now(),
  store: KeyValueStore = defaultStore()
): Promise<VerifyResult> {
  let record: StoredPin;
  try {
    const raw = store.getItem(PIN_KEY);
    if (!raw) return { ok: false, reason: 'tidak_ada_pin' };
    record = JSON.parse(raw) as StoredPin;
  } catch {
    return { ok: false, reason: 'tidak_ada_pin' };
  }

  const attempts = readAttempts(store);
  if (attempts.lockedUntil > now) {
    return { ok: false, reason: 'terkunci', secondsLeft: Math.ceil((attempts.lockedUntil - now) / 1000) };
  }

  const candidate = await derive(pin, fromBase64(record.salt), record.iterations);
  if (constantTimeEqual(candidate, fromBase64(record.hash))) {
    writeAttempts(store, { failures: 0, lockedUntil: 0 });
    return { ok: true };
  }

  const failures = attempts.failures + 1;
  if (failures >= MAX_FREE_ATTEMPTS) {
    // 30 detik, lalu menggandakan setiap kegagalan berikutnya (maksimal 15 menit).
    const extra = failures - MAX_FREE_ATTEMPTS;
    const waitSeconds = Math.min(30 * 2 ** extra, 15 * 60);
    writeAttempts(store, { failures, lockedUntil: now + waitSeconds * 1000 });
    return { ok: false, reason: 'terkunci', secondsLeft: waitSeconds };
  }
  writeAttempts(store, { failures, lockedUntil: 0 });
  return { ok: false, reason: 'salah', attemptsLeft: MAX_FREE_ATTEMPTS - failures };
}

export function removePin(store: KeyValueStore = defaultStore()): void {
  try {
    store.removeItem(PIN_KEY);
    store.removeItem(PIN_ATTEMPTS_KEY);
  } catch {
    // diabaikan
  }
}
