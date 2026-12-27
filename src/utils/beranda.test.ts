import { describe, expect, it } from 'vitest';
import { applyGoldAction } from '../domain/bookkeeping/goldActions';
import { filterGoldLedger, getGoldLedger } from '../domain/bookkeeping/gold';
import { createSampleState } from '../data/seedData';
import { BookkeepingState } from '../types/bookkeeping';
import { getDayCash, getRecentActivity, needsBackupReminder } from './analytics';
import { toDateInputValue } from './format';

const today = toDateInputValue();

function goldOnlyBook(): BookkeepingState {
  const base = createSampleState();
  const state = { ...base, usingSampleData: false, transactions: [], goldItems: [], goldSales: [] };
  return applyGoldAction(
    state,
    { type: 'gold/buy', input: { date: today, accountId: state.accounts[0].id, items: [{ description: 'cincin', cost: 500_000 }] } },
    new Date().toISOString(),
    'hp-a'
  ).state;
}

describe('Beranda dan emas', () => {
  it('mengingatkan cadangan walau hanya ada catatan emas', () => {
    expect(needsBackupReminder(goldOnlyBook(), null)).toBe(true);
    expect(needsBackupReminder(goldOnlyBook(), today)).toBe(false);
    expect(needsBackupReminder({ ...goldOnlyBook(), usingSampleData: true }, null)).toBe(false);
  });

  it('memuat emas di catatan terakhir, tanpa yang dibatalkan', () => {
    const state = goldOnlyBook();
    expect(getRecentActivity(state).map((e) => e.source)).toEqual(['emas']);
    const voided = applyGoldAction(state, { type: 'gold/voidItem', id: state.goldItems[0].id }, new Date().toISOString(), 'hp-a').state;
    expect(getRecentActivity(voided)).toEqual([]);
  });
});

describe('Uang hari ini', () => {
  it('menghitung emas terpisah dan mengabaikan hari lain', () => {
    expect(getDayCash(goldOnlyBook(), today)).toEqual({ masuk: 0, keluar: 0, emas: -500_000 });
    expect(getDayCash(goldOnlyBook(), '2000-01-01')).toEqual({ masuk: 0, keluar: 0, emas: 0 });
  });
});

describe('Filter Riwayat untuk emas', () => {
  it('mengikuti periode, jenis, dan pencarian', () => {
    const rows = getGoldLedger(goldOnlyBook());
    const base = { query: '', accountId: 'semua', kind: 'semua', showVoided: false, matchesDate: () => true, accountName: () => '' };
    expect(filterGoldLedger(rows, base)).toHaveLength(1);
    expect(filterGoldLedger(rows, { ...base, kind: 'masuk' })).toHaveLength(0);
    expect(filterGoldLedger(rows, { ...base, query: 'CINCIN' })).toHaveLength(1);
    expect(filterGoldLedger(rows, { ...base, matchesDate: () => false })).toHaveLength(0);
  });
});
