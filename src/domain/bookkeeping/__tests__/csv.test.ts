import { describe, expect, it } from 'vitest';
import { csvText, inCsvPeriod, monthCsvPeriod } from '../../../utils/csv';

describe('csvText', () => {
  it('menetralkan teks yang bisa dibaca sebagai rumus', () => {
    for (const bad of ['=1+1', '+62', '-x', '@SUM(A1)', '\tx']) {
      expect(csvText(bad)).toBe(`"'${bad}"`);
    }
  });

  it('menjaga teks biasa, koma, dan tanda kutip', () => {
    expect(csvText('Cincin, "polos"')).toBe('"Cincin, ""polos"""');
    expect(csvText(undefined)).toBe('""');
  });
});

describe('periode ekspor CSV', () => {
  it('membatasi tanggal secara inklusif', () => {
    const hari = { from: '2026-12-28', to: '2026-12-28', suffix: 'hari' };
    expect(inCsvPeriod('2026-12-28', hari)).toBe(true);
    expect(inCsvPeriod('2026-12-27', hari)).toBe(false);
    expect(inCsvPeriod('2026-12-29', hari)).toBe(false);
  });

  it('periode bulan dan tanpa periode', () => {
    expect(inCsvPeriod('2026-11-30', monthCsvPeriod('2026-12'))).toBe(false);
    expect(inCsvPeriod('2026-12-31', monthCsvPeriod('2026-12'))).toBe(true);
    expect(inCsvPeriod('2020-01-01')).toBe(true);
  });
});
