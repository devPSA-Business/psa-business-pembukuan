// Spasi tak-terputus: "Rp" tidak boleh terpisah dari angkanya saat teks pindah baris.
export function formatRp(value: number): string {
  const abs = Math.round(Math.abs(value));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return value < 0 ? `-Rp\u00A0${formatted}` : `Rp\u00A0${formatted}`;
}

export function formatRpCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp\u00A0${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}Rp\u00A0${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp\u00A0${Math.round(abs / 1_000)}rb`;
  }
  return formatRp(value);
}

export function formatInputDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return new Intl.NumberFormat('id-ID').format(Number(digits));
}

export function parseNumericInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(days: number, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export function monthKeyOf(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTHS_LONG_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatDateID(dateStr: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

export function formatTimeID(isoStr: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}.${mm}`;
}

export function formatDateTimeID(isoStr: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return `${formatDateID(toDateInputValue(d))}, ${formatTimeID(isoStr)}`;
}

export function formatDateShortID(dateStr: string): string {
  if (!dateStr) return '-';
  const [, m, d] = dateStr.split('-').map(Number);
  if (!m || !d) return dateStr;
  return `${d} ${MONTHS_SHORT_ID[m - 1]}`;
}

export function formatMonthID(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTHS_LONG_ID[m - 1]} ${y}`;
}

export function formatMonthShortID(monthKey: string): string {
  const [, m] = monthKey.split('-').map(Number);
  if (!m) return monthKey;
  return MONTHS_SHORT_ID[m - 1];
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

export function daysFromToday(dateStr: string): number {
  return daysBetween(toDateInputValue(), dateStr);
}

export function getDebtPaidAmount(payments: { amount: number; voided?: boolean }[]): number {
  return payments.reduce((sum, p) => (p.voided ? sum : sum + p.amount), 0);
}

export function isDebtActive(debt: { status?: string; deletedAt?: string }): boolean {
  return !debt.deletedAt && (!debt.status || debt.status === 'aktif');
}

export function isActiveRecord(record: { deletedAt?: string }): boolean {
  return !record.deletedAt;
}

export function isMonthClosedEntry(entry: { status?: 'closed' | 'open' }): boolean {
  return entry.status !== 'open';
}

export function generateId(prefix: string): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** True jika HP/browser mendukung menu "Bagikan" untuk berkas (WhatsApp, Drive, dll). */
export function canShareFiles(): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
    if (typeof navigator.canShare !== 'function') return false;
    const probe = new File(['{}'], 'uji.json', { type: 'application/json' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Membuka menu Bagikan bawaan HP dengan berkas terlampir.
 * Mengembalikan 'dibagikan', 'dibatalkan' (pengguna menutup menu), atau 'tidak_didukung'.
 */
export async function shareFile(
  content: string,
  filename: string,
  mimeType: string,
  title: string
): Promise<'dibagikan' | 'dibatalkan' | 'tidak_didukung'> {
  if (!canShareFiles()) return 'tidak_didukung';
  try {
    const file = new File([content], filename, { type: mimeType });
    await navigator.share({ files: [file], title });
    return 'dibagikan';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'dibatalkan';
    return 'tidak_didukung';
  }
}

export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Contoh: "Jumat, 1 Januari 2027". */
export function formatDayDateID(date: Date): string {
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
