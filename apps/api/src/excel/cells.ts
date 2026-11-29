// Écriture et lecture des cellules : formules neutralisées, dates de Tunis.
import ExcelJS from 'exceljs';

const FORMULA_START = /^[=+\-@\t\r]/;

/** Un texte qui ressemble à une formule reçoit une apostrophe. */
export const escapeText = (text: string) =>
  FORMULA_START.test(text) ? `'${text}` : text;

/** À la lecture : on retire l'apostrophe ajoutée à l'export, et elle seule. */
export const unescapeText = (text: string) =>
  text.startsWith("'") && FORMULA_START.test(text.slice(1))
    ? text.slice(1)
    : text;

export type CellValue = string | number | boolean | Date | null | undefined;

/** Excel n'a pas de fuseau : on écrit l'heure telle qu'on la lit à Tunis. */
export const tunisWallTime = (date: Date) =>
  new Date(date.getTime() + 3_600_000);

export const tunisDay = (date = new Date()) =>
  tunisWallTime(date).toISOString().slice(0, 10);

export const fileName = (kind: string) =>
  `la-sirene-${kind}-${tunisDay()}.xlsx`;

export type ColumnFormat = 'text' | 'money' | 'date' | 'general';

export interface Column {
  header: string;
  format?: ColumnFormat;
}

const NUMBER_FORMATS: Record<ColumnFormat, string | undefined> = {
  // « @ » : un code-barres ou un SKU reste du texte (zéros de tête gardés).
  text: '@',
  money: '0.000',
  date: 'dd/mm/yyyy hh:mm',
  general: undefined,
};

/** Une feuille : en-tête figé en gras, largeurs et formats. */
export function addTable(
  workbook: ExcelJS.Workbook,
  name: string,
  columns: Column[],
  rows: CellValue[][],
): ExcelJS.Worksheet {
  const sheet = workbook.addWorksheet(sheetName(workbook, name), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  const widths = columns.map((column) => column.header.length);
  sheet.addRow(columns.map((column) => escapeText(column.header)));
  sheet.getRow(1).font = { bold: true };

  for (const values of rows) {
    sheet.addRow(
      values.map((value, i) => {
        const cell =
          typeof value === 'string'
            ? escapeText(value)
            : value instanceof Date
              ? tunisWallTime(value)
              : (value ?? null);
        const length =
          value instanceof Date
            ? 16
            : String(value ?? '').split('\n')[0].length;
        widths[i] = Math.max(widths[i], length);
        return cell;
      }),
    );
  }
  columns.forEach((column, i) => {
    const target = sheet.getColumn(i + 1);
    target.width = Math.min(60, Math.max(10, widths[i] + 2));
    const format = NUMBER_FORMATS[column.format ?? 'general'];
    if (format) {
      target.numFmt = format;
    }
  });
  return sheet;
}

/** 31 caractères au maximum, sans signe interdit, et jamais deux fois. */
export function sheetName(workbook: ExcelJS.Workbook, wanted: string): string {
  const base = wanted.replace(/[*?:\\/[\]]/g, ' ').slice(0, 31) || 'Feuille';
  let name = base;
  for (let n = 2; workbook.getWorksheet(name); n++) {
    name = `${base.slice(0, 28)} ${n}`;
  }
  return name;
}

export async function toBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Valeur simple d'une cellule lue : jamais de formule. */
export function readValue(value: ExcelJS.CellValue): CellValue {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    return unescapeText(value);
  }
  if (typeof value !== 'object' || value instanceof Date) {
    return value as number | boolean | Date;
  }
  if ('richText' in value) {
    return unescapeText(value.richText.map((part) => part.text).join(''));
  }
  if ('hyperlink' in value) {
    return unescapeText(String(value.text ?? ''));
  }
  if ('error' in value) {
    return String(value.error);
  }
  return readValue((value as { result?: ExcelJS.CellValue }).result ?? null);
}
