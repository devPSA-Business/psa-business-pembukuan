import { describe, expect, it } from 'vitest';
import { isLegacyCashAdjustment as isCashAdjustment } from '../../accounting/classify';

describe('Penyesuaian Kas tidak boleh ditentukan oleh nomor nota saja', () => {
  const ref = 'REKONSILIASI';
  it('nota ketikan pengguna tetap catatan biasa', () => {
    expect(isCashAdjustment({ reference: ref })).toBe(false);
    expect(isCashAdjustment({ reference: ref, counterparty: 'Bu Sari' })).toBe(false);
  });
  it('catatan sistem tetap dikenali walau salah satu teksnya dikoreksi', () => {
    expect(isCashAdjustment({ reference: ref, counterparty: 'Penyesuaian Cek Saldo' })).toBe(true);
    expect(isCashAdjustment({ reference: ref, note: 'Koreksi saldo nyata: selisih laci' })).toBe(true);
  });
});
