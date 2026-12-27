/**
 * Sel teks CSV. Teks yang diawali = + - @ (atau tab/CR) diberi tanda petik tunggal
 * agar aplikasi spreadsheet tidak menjalankannya sebagai rumus.
 */
export function csvText(value: string | undefined): string {
  const text = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
