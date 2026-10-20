export type CsvValue = string | number | Date | null;

/** Échappe les guillemets et neutralise les formules de tableur (injection CSV). */
export const csvCell = (value: CsvValue) => {
  const raw = value instanceof Date ? value.toISOString() : String(value ?? '');
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",;\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** CSV séparé par des points-virgules (tableurs français), UTF-8. */
export const toCsv = (columns: string[], rows: CsvValue[][]) =>
  [columns, ...rows].map((row) => row.map(csvCell).join(';')).join('\n') + '\n';
