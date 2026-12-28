import { BookkeepingState } from '../../types/bookkeeping';
import { storageKey } from '../../utils/namespace';
import { createSampleState } from '../../data/seedData';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from './migrations';
import * as book from './bookStore';

export const STORAGE_KEY = storageKey('bookkeeping_v1');
export const BACKUP_RAW_KEY = storageKey('bookkeeping_raw_corrupt');
export const LAST_BACKUP_KEY = storageKey('last_backup_at');
export const LAST_MERGE_KEY = storageKey('last_merge_at');
export const PRE_RESTORE_KEY = storageKey('before_restore');

export interface LoadStorageResult {
  state: BookkeepingState;
  isFirstRun: boolean;
  notice?: { tone: 'warning' | 'error'; message: string };
  /** Data asli tidak bisa dibaca: aplikasi tidak boleh menulis apa pun sampai pengguna memutuskan. */
  recovery?: { raw: string | null; reason: string };
}

export function loadStateFromStorage(): LoadStorageResult {
  let raw: string | null = null;
  try {
    raw = book.getItem(STORAGE_KEY);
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
        recovery: { raw, reason: migrated.error },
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
      recovery: {
        raw,
        reason: raw ? 'Isi file data rusak.' : 'Penyimpanan perangkat tidak dapat diakses.',
      },
    };
  }
}

export async function saveStateToStorage(
  state: BookkeepingState
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const envelope = createBackupEnvelope(state);
    // Laporkan berhasil hanya setelah IndexedDB/localStorage menyelesaikan penulisan.
    await book.writeBatch({ [STORAGE_KEY]: JSON.stringify(envelope) });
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
    return book.getItem(STORAGE_KEY) || localStorage.getItem(BACKUP_RAW_KEY);
  } catch {
    return null;
  }
}

/** Menyimpan salinan mentah data asli. true hanya bila salinan benar-benar ada. */
export function keepRawCopy(raw: string): boolean {
  try {
    if (localStorage.getItem(BACKUP_RAW_KEY) !== raw) localStorage.setItem(BACKUP_RAW_KEY, raw);
    return localStorage.getItem(BACKUP_RAW_KEY) === raw;
  } catch {
    return false;
  }
}

/**
 * Mengganti isi buku yang tersimpan dan (bila diminta) salinan Urungkan dalam satu transaksi.
 * Promise baru selesai setelah data benar-benar tertulis; bila gagal, buku lama tetap utuh.
 */
export async function commitBookReplacement(
  next: BookkeepingState,
  options: { undoFrom?: BookkeepingState | null; clearUndo?: boolean } = {}
): Promise<void> {
  const puts: Record<string, string> = {
    [STORAGE_KEY]: JSON.stringify(createBackupEnvelope(next)),
  };
  const deletes: string[] = [];
  if (options.undoFrom) puts[PRE_RESTORE_KEY] = JSON.stringify(createBackupEnvelope(options.undoFrom));
  else if (options.clearUndo) deletes.push(PRE_RESTORE_KEY);
  await book.writeBatch(puts, deletes);
}

export function readPreRestore(): { savedAt: string; state: BookkeepingState } | null {
  try {
    const raw = book.getItem(PRE_RESTORE_KEY);
    if (!raw) return null;
    const result = parseAndMigrateBookkeepingData(JSON.parse(raw) as unknown);
    return result.ok ? { savedAt: result.data.savedAt, state: result.data.state } : null;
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

export function readLastMergeDate(): string | null {
  try {
    return localStorage.getItem(LAST_MERGE_KEY);
  } catch {
    return null;
  }
}

export function markMergeDone(isoDate: string = new Date().toISOString()): void {
  try {
    localStorage.setItem(LAST_MERGE_KEY, isoDate);
  } catch {
    // Non-blocking best-effort metadata
  }
}

/** Menghapus SELURUH data aplikasi di perangkat ini (buku, cadangan darurat, PIN). Tidak bisa dibatalkan. */
export function wipeAllLocalData(): Promise<void> {
  return book.wipeBookStore([
    STORAGE_KEY,
    BACKUP_RAW_KEY,
    LAST_BACKUP_KEY,
    LAST_MERGE_KEY,
    PRE_RESTORE_KEY,
    storageKey('pin_v1'),
    storageKey('pin_attempts_v1'),
  ]);
}

/** Ukuran buku tersimpan dalam KB (perkiraan). null bila tak terbaca. */
export function readBookSizeKB(): number | null {
  try {
    return Math.ceil((book.getItem(STORAGE_KEY)?.length ?? 0) / 1024);
  } catch {
    return null;
  }
}

export const initStorage = (): Promise<void> => book.initBookStore([STORAGE_KEY, PRE_RESTORE_KEY]);
