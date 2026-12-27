import { describe, expect, it } from 'vitest';
import { applyGoldAction } from '../domain/bookkeeping/goldActions';
import { createSampleState } from '../data/seedData';
import { BookkeepingState } from '../types/bookkeeping';
import { getRecentActivity, needsBackupReminder } from './analytics';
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
