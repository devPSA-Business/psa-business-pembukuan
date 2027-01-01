import { BookkeepingState } from '../../types/bookkeeping';
import { resolveGold } from './gold';
import { parseAndMigrateBookkeepingData } from './migrations';

export interface BackupSummary {
  transactions: number;
  /** Barang emas yang masih disimpan (belum terjual dan tidak batal). */
  goldHeld: number;
  /** Penjualan emas yang sah dan dihitung. */
  goldSales: number;
  /** Jumlah catatan emas (barang + penjualan), termasuk yang batal. 0 berarti cadangan tidak memuat emas. */
  goldNotes: number;
  /** Pesanan jasa yang tidak dibatalkan. */
  orders: number;
  /** Tanggal terakhir dari transaksi aktif maupun catatan emas yang dihitung. */
  lastDate: string | null;
}

export function summarize(state: BookkeepingState): BackupSummary {
  const active = state.transactions.filter((t) => !t.voided);
  const goldItems = state.goldItems ?? [];
  const goldSales = state.goldSales ?? [];
  const gold = resolveGold({ goldItems, goldSales });
  const dates = [
    ...active.map((t) => t.date),
    ...goldItems.filter((i) => !i.voided).map((i) => i.date),
    ...gold.validSales.map((s) => s.date),
  ];
  return {
    transactions: active.length,
    goldHeld: gold.held.length,
    goldSales: gold.validSales.length,
    goldNotes: goldItems.length + goldSales.length,
    orders: (state.serviceOrders ?? []).filter((o) => !o.cancelledAt).length,
    lastDate: dates.reduce<string | null>((max, d) => (!max || d > max ? d : max), null),
  };
}

export type BackupReadResult =
  | {
      ok: true;
      state: BookkeepingState;
      savedAt: string | null;
      migratedFrom?: number;
      warnings: string[];
      /** File berisi data contoh (penanda ini dilepas dari `state` untuk pemulihan). */
      isSample: boolean;
      summary: BackupSummary;
    }
  | { ok: false; error: string; encrypted?: boolean };

function isEncryptedBackupEnvelope(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const record = raw as Record<string, unknown>;
  if (record.encrypted === true) return true;
  if (typeof record.cipher === 'string' && record.cipher.toUpperCase().includes('AES')) return true;
  if (typeof record.format === 'string' && record.format.toLowerCase().includes('encrypted')) return true;
  return false;
}

/** Membaca file cadangan TANPA mengubah apa pun. */
export function readBackupText(text: string): BackupReadResult {
  try {
    const json = JSON.parse(text) as { savedAt?: unknown };
    if (isEncryptedBackupEnvelope(json)) {
      return {
        ok: false,
        encrypted: true,
        error:
          'File cadangan ini terenkripsi (memerlukan kata sandi pembuka). Versi aplikasi saat ini belum dapat membuka file terenkripsi.',
      };
    }
    const result = parseAndMigrateBookkeepingData(json);
    if (!result.ok) return { ok: false, error: result.error };
    const state = { ...result.data.state, usingSampleData: false };
    return {
      ok: true,
      state,
      savedAt: typeof json.savedAt === 'string' ? json.savedAt : null,
      migratedFrom: result.migratedFrom,
      warnings: result.warnings,
      isSample: result.data.state.usingSampleData,
      summary: summarize(state),
    };
  } catch {
    return { ok: false, error: 'File cadangan bukan JSON valid atau rusak.' };
  }
}
