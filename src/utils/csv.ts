/**
 * Sel teks CSV. Teks yang diawali = + - @ (atau tab/CR) diberi tanda petik tunggal
 * agar aplikasi spreadsheet tidak menjalankannya sebagai rumus.
 */
export function csvText(value: string | undefined): string {
  const text = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Rentang tanggal ekspor CSV (inklusif). Batas kosong berarti tanpa batas. */
export interface CsvPeriod {
  from?: string;
  to?: string;
  /** Akhiran nama file, mis. "2026-12" atau "hari-2026-12-28". */
  suffix: string;
}

export function inCsvPeriod(date: string, period?: CsvPeriod): boolean {
  if (!period) return true;
  return (!period.from || date >= period.from) && (!period.to || date <= period.to);
}

export function monthCsvPeriod(monthKey: string): CsvPeriod {
  return { from: `${monthKey}-01`, to: `${monthKey}-31`, suffix: monthKey };
}
