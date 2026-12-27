import { describe, expect, it } from 'vitest';
import { createEmptyState, createSampleState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { readBackupText, summarize } from '../backupPreview';
import { createBackupEnvelope } from '../migrations';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};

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

  it('ringkasan pemulihan menghitung emas yang disimpan dan tanggal terakhirnya', () => {
    const state = run(createEmptyState(), {
      type: 'gold/buy',
      input: {
        date: '2026-12-10',
        accountId: 'acc_tunai',
        items: [
          { description: 'Cincin', cost: 500_000 },
          { description: 'Kalung', cost: 700_000 },
        ],
      },
    });
    const summary = summarize(state);
    expect(summary.transactions).toBe(0);
    expect(summary.goldHeld).toBe(2);
    expect(summary.goldSales).toBe(0);
    expect(summary.goldNotes).toBe(2);
    expect(summary.lastDate).toBe('2026-12-10');
  });

  it('ringkasan membedakan emas terjual, disimpan, dan batal', () => {
    const bought = run(createEmptyState(), {
      type: 'gold/buy',
      input: {
        date: '2026-12-10',
        accountId: 'acc_tunai',
        items: [
          { description: 'Barang 1', cost: 500_000 },
          { description: 'Barang 2', cost: 700_000 },
          { description: 'Barang 3', cost: 800_000 },
        ],
      },
    });
    const sold = run(bought, {
      type: 'gold/sell',
      input: { date: '2026-12-12', accountId: 'acc_tunai', itemIds: [bought.goldItems[0].id], amount: 550_000 },
    });
    const voided = run(sold, { type: 'gold/voidItem', id: sold.goldItems[2].id });
    const summary = summarize(voided);
    expect(summary.goldHeld).toBe(1);
    expect(summary.goldSales).toBe(1);
    expect(summary.goldNotes).toBe(4); // 3 barang + 1 penjualan
    expect(summary.lastDate).toBe('2026-12-12');
  });

  it('cadangan berisi emas saja tetap terbaca lewat readBackupText dengan ringkasan emas', () => {
    const state = run(createEmptyState(), {
      type: 'gold/buy',
      input: { date: '2026-12-10', accountId: 'acc_tunai', items: [{ description: 'Cincin', cost: 500_000 }] },
    });
    const result = readBackupText(JSON.stringify(createBackupEnvelope(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.summary.goldHeld).toBe(1);
    expect(result.summary.lastDate).toBe('2026-12-10');
  });
});
