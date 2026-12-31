import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSampleState } from '../../../data/seedData';
import { isDisposableBook } from '../disposable';
import { parseAndMigrateBookkeepingData } from '../migrations';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { BookkeepingState } from '../../../types/bookkeeping';

const run = (s: BookkeepingState, a: BookkeepingAction) => {
  const r = applyBookkeepingAction(s, a);
  expect(r.feedback.ok, r.feedback.message).toBe(true);
  return r.state;
};
/** Seperti dimuat ulang dari penyimpanan. */
const reload = (s: BookkeepingState) => {
  const r = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(s)));
  if (!r.ok) throw new Error(r.error);
  return r.data.state;
};

describe('data contoh yang sudah diubah tidak boleh dianggap bisa dibuang', () => {
  afterEach(() => vi.useRealTimers());

  it('tetap bisa dibuang bila belum diubah, juga setelah ganti bulan', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T05:00:00Z'));
    const saved = JSON.stringify(createSampleState());
    vi.setSystemTime(new Date('2027-02-20T05:00:00Z'));
    expect(isDisposableBook(reload(JSON.parse(saved)))).toBe(true);
  });

  it('mengenali koreksi catatan, tanggal saja, dan nama akun', () => {
    const s = createSampleState();
    const { id } = s.transactions[0];
    expect(isDisposableBook(run(s, { type: 'transaction/update', id, patch: { amount: 1000 } }))).toBe(false);
    expect(isDisposableBook(run(s, { type: 'transaction/update', id, patch: { date: s.transactions[1].date } }))).toBe(false);
    const acc = run(s, { type: 'account/update', id: s.accounts[0].id, patch: { name: 'Laci Depan' } });
    expect(isDisposableBook(acc)).toBe(false);
  });
});
