import { describe, expect, it } from 'vitest';
import { createSampleState } from '../../../data/seedData';
import { readBackupText, summarize } from '../backupPreview';
import { createBackupEnvelope } from '../migrations';

describe('cadangan', () => {
  it('cadangkan lalu baca menghasilkan transaksi dan ringkasan yang sama', () => {
    const state = createSampleState();
    const result = readBackupText(JSON.stringify(createBackupEnvelope(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.transactions).toEqual(state.transactions);
    expect(result.summary).toEqual(summarize(state));
  });

  it.each(['{"terpotong":', '{"bukan":"buku"}'])('menolak file rusak: %s', (text) => {
    expect(readBackupText(text).ok).toBe(false);
  });
});
