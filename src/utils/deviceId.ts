import { storageKey } from './namespace';

const DEVICE_ID_KEY = storageKey('device_id_v1');

let memoryFallbackDeviceId: string | null = null;

function createUuid(): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return `dev_${globalThis.crypto.randomUUID()}`;
  }
  return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * ID perangkat lokal (UUID acak, bukan data pribadi).
 * Sengaja TIDAK pernah ikut diekspor atau ditimpa saat pulihkan cadangan agar tiap HP
 * tetap memiliki identitas sendiri untuk deteksi perubahan lintas perangkat.
 */
export function getLocalDeviceId(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(DEVICE_ID_KEY);
      if (existing && existing.trim().length > 0) return existing;
      const created = createUuid();
      localStorage.setItem(DEVICE_ID_KEY, created);
      return created;
    }
  } catch {
    // Fallback ke memori jika penyimpanan browser diblokir
  }
  if (!memoryFallbackDeviceId) {
    memoryFallbackDeviceId = createUuid();
  }
  return memoryFallbackDeviceId;
}
