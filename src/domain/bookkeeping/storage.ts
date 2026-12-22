import { BookkeepingState } from '../../types/bookkeeping';
import { createSampleState } from '../../data/seedData';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from './migrations';

export const STORAGE_KEY = 'psa_business_bookkeeping_v1';
export const BACKUP_RAW_KEY = 'psa_business_bookkeeping_raw_corrupt';
export const LAST_BACKUP_KEY = 'psa_business_last_backup_at';

export interface LoadStorageResult {
  state: BookkeepingState;
  isFirstRun: boolean;
  notice?: { tone: 'warning' | 'error'; message: string };
}

export function loadStateFromStorage(): LoadStorageResult {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createSampleState(), isFirstRun: true };
    }
    const parsedJson = JSON.parse(raw) as unknown;
    const migrated = parseAndMigrateBookkeepingData(parsedJson);
    if (!migrated.ok) {
      // Preserve raw corrupt payload so the user never loses data silently
      try {
        localStorage.setItem(BACKUP_RAW_KEY, raw);
      } catch {
        // Best-effort snapshot only
      }
      return {
        state: createSampleState(),
        isFirstRun: false,
        notice: {
          tone: 'error',
          message: `Data lokal lama tidak dapat dibaca (${migrated.error}). Salinan mentah disimpan aman di perangkat; gunakan tombol Pulihkan Cadangan jika Anda memiliki file JSON.`,
        },
      };
    }
    return {
      state: migrated.data.state,
      isFirstRun: false,
      notice:
        migrated.migratedFrom !== undefined
          ? {
              tone: 'warning',
              message: migrated.warnings[0],
            }
          : undefined,
    };
  } catch {
    // JSON rusak: simpan salinan mentah sebelum buku utama ditimpa.
    if (raw) {
      try {
        localStorage.setItem(BACKUP_RAW_KEY, raw);
      } catch {
        // Upaya terbaik saja
      }
    }
    return {
      state: createSampleState(),
      isFirstRun: false,
      notice: {
        tone: 'error',
        message: 'Penyimpanan lokal tidak dapat diakses atau rusak. Memuat tampilan sementara.',
      },
    };
  }
}

export function saveStateToStorage(state: BookkeepingState): { ok: true } | { ok: false; error: string } {
  try {
    const envelope = createBackupEnvelope(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: isQuota
        ? 'Penyimpanan perangkat penuh! Segera unduh cadangan JSON di Pengaturan agar data terbaru tidak hilang.'
        : 'Gagal menyimpan data ke perangkat ini. Segera unduh cadangan JSON di Pengaturan.',
    };
  }
}

export function readRawBackupFromStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY) || localStorage.getItem(BACKUP_RAW_KEY);
  } catch {
    return null;
  }
}

export function readLastBackupDate(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function markBackupDone(isoDate: string = new Date().toISOString()): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, isoDate);
  } catch {
    // Non-blocking best-effort metadata
  }
}

/** Menghapus SELURUH data aplikasi di perangkat ini (buku, cadangan darurat, PIN). Tidak bisa dibatalkan. */
export function wipeAllLocalData(): void {
  const keys = [
    STORAGE_KEY,
    BACKUP_RAW_KEY,
    LAST_BACKUP_KEY,
    'psa_business_pin_v1',
    'psa_business_pin_attempts_v1',
  ];
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // diabaikan
    }
  }
}
