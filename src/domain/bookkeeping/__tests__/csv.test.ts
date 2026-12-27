import { describe, expect, it } from 'vitest';
import { csvText } from '../../../utils/csv';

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
