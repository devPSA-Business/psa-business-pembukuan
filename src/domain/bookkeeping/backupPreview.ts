import { BookkeepingState } from '../../types/bookkeeping';
import { parseAndMigrateBookkeepingData } from './migrations';

export interface BackupSummary {
  transactions: number;
  lastDate: string | null;
}

export function summarize(state: BookkeepingState): BackupSummary {
  const active = state.transactions.filter((t) => !t.voided);
  return {
    transactions: active.length,
    lastDate: active.reduce<string | null>((max, t) => (!max || t.date > max ? t.date : max), null),
  };
}

export type BackupReadResult =
  | { ok: true; state: BookkeepingState; savedAt: string | null; summary: BackupSummary }
  | { ok: false; error: string };

/** Membaca file cadangan TANPA mengubah apa pun. */
export function readBackupText(text: string): BackupReadResult {
  try {
    const json = JSON.parse(text) as { savedAt?: unknown };
    const result = parseAndMigrateBookkeepingData(json);
    if (!result.ok) return { ok: false, error: result.error };
    const state = { ...result.data.state, usingSampleData: false };
    return {
      ok: true,
      state,
      savedAt: typeof json.savedAt === 'string' ? json.savedAt : null,
      summary: summarize(state),
    };
  } catch {
    return { ok: false, error: 'File cadangan bukan JSON valid atau rusak.' };
  }
}
