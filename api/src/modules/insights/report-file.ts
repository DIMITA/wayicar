import { PDFDocument } from 'pdf-lib';
import { CsvValue, toCsv } from '../../common/csv/csv';
import { identifyPdf } from '../../common/pdf/pdf-archive';
import { drawPdfFooter, embedPdfFonts, PdfWriter } from '../../common/pdf/pdf-writer';
import { toXlsx } from '../../common/spreadsheet/xlsx';
import { ReportFormat } from './domain/owner-report';
import { StatsPeriod } from './domain/owner-stats';

export interface ReportTable {
  title: string;
  columns: string[];
  rows: CsvValue[][];
  /** Totaux affichés en tête du PDF et du JSON. */
  summary?: [string, CsvValue][];
}

export const REPORT_MIME: Record<ReportFormat, string> = {
  [ReportFormat.Csv]: 'text/csv; charset=utf-8',
  [ReportFormat.Xlsx]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  [ReportFormat.Pdf]: 'application/pdf',
  [ReportFormat.Json]: 'application/json; charset=utf-8',
};

const text = (value: CsvValue) => {
  if (value === null || value === '') return '–';
  if (value instanceof Date) return value.toISOString().slice(0, 16).replace('T', ' ');
  return typeof value === 'number' ? value.toLocaleString('fr-FR') : value;
};

async function toPdf(table: ReportTable, period: StatsPeriod, now: Date): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading(table.title, 18);
  writer.muted(`Du ${period.from} au ${period.to}. Montants en FCFA, heures UTC.`);
  writer.gap();
  for (const [label, value] of table.summary ?? []) writer.row(label, text(value), true);
  writer.gap();
  if (!table.rows.length) writer.paragraph('Aucune donnée sur cette période.');
  for (const [first, ...others] of table.rows) {
    writer.paragraph(text(first), fonts.bold);
    writer.paragraph(
      others.map((value, index) => `${table.columns[index + 1]} : ${text(value)}`).join('  ·  '),
    );
    writer.gap(6);
  }
  drawPdfFooter(doc, fonts.regular, `Wayicar · ${table.title}`);
  identifyPdf(doc, { title: table.title, created: now, modified: now });
  return Buffer.from(await doc.save());
}

export async function renderReport(
  format: ReportFormat,
  table: ReportTable,
  period: StatsPeriod,
  now: Date,
): Promise<Buffer> {
  switch (format) {
    case ReportFormat.Csv:
      return Buffer.from(toCsv(table.columns, table.rows));
    case ReportFormat.Xlsx:
      return toXlsx(table.title, table.columns, table.rows);
    case ReportFormat.Pdf:
      return toPdf(table, period, now);
    case ReportFormat.Json:
      return Buffer.from(
        JSON.stringify({
          title: table.title,
          period,
          generatedAt: now,
          summary: Object.fromEntries(table.summary ?? []),
          rows: table.rows.map((row) =>
            Object.fromEntries(row.map((value, index) => [table.columns[index], value])),
          ),
        }),
      );
  }
}
