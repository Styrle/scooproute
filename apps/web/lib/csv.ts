/**
 * Quote a single CSV field per RFC 4180: fields containing a comma, double
 * quote, or newline are wrapped in double quotes, and embedded double quotes are
 * doubled. Everything else is emitted as-is. Shared so every CSV export (t46
 * sales export and any future one) escapes identically.
 */
export function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
