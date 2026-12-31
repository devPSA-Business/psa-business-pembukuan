import { createEmptyState, createSampleState } from '../../data/seedData';
import { BookkeepingState } from '../../types/bookkeeping';
import { parseAndMigrateBookkeepingData } from './migrations';

const DATE_LIKE = /^\d{4}-\d{2}(-\d{2}(T[\d:.]+Z?)?)?$/;

/** Isi buku tanpa nilai tanggal (tanggal data contoh mengikuti hari dibuat) dan tanpa nama usaha. */
function fingerprint(state: BookkeepingState): string {
  const parsed = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(state)));
  const book = parsed.ok ? parsed.data.state : state;
  return JSON.stringify({ ...book, businessName: '', usingSampleData: false }, (_key, value: unknown) => {
    if (typeof value === 'string') return DATE_LIKE.test(value) ? '#' : value;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
    }
    return value;
  });
}

/**
 * Buku tanpa perubahan milik pengguna: masih persis kosong atau persis data contoh.
 * Saat buku seperti ini diganti, salinan Urungkan yang lama jangan ditimpa.
 */
export function isDisposableBook(state: BookkeepingState): boolean {
  const current = fingerprint(state);
  return current === fingerprint(createEmptyState()) || current === fingerprint(createSampleState());
}
