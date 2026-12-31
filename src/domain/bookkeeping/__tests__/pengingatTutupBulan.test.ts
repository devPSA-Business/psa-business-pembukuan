import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { buildBusinessReminders } from '../../../utils/analytics';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-05T03:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const gold = { id: 'g1', date: '2026-12-10', description: 'Cincin', cost: 500000, accountId: 'kas', createdAt: '2026-12-10T03:00:00Z' };
const ids = (voided: boolean) =>
  buildBusinessReminders({ ...createEmptyState(), goldItems: [{ ...gold, voided }] }).map((r) => r.id);

describe('A11: pengingat tutup bulan menghitung emas', () => {
  it('muncul bila bulan lalu hanya berisi emas', () => expect(ids(false)).toContain('rem_close_prev'));
  it('tidak muncul bila catatan emas dibatalkan', () => expect(ids(true)).not.toContain('rem_close_prev'));
});
