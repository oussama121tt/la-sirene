// Lecture d'un classeur déjà assaini : des valeurs, feuille par feuille.
import ExcelJS from 'exceljs';
import { ERROR_COLUMN, META_SHEET, headerKey } from './catalog-columns.js';
import { LISTS_SHEET, README_SHEET } from './catalog-columns.js';
import { readValue, unescapeText } from './cells.js';
import {
  FileRefused,
  MAX_ROWS,
  NOT_XLSX,
  sanitizeWorkbook,
  TOO_MANY_ROWS,
} from './zip-guard.js';

export type Cell = string | null;

export interface ParsedRow {
  /** Numéro de ligne dans Excel. */
  line: number;
  cells: Cell[];
}

export interface ParsedSheet {
  name: string;
  familyId: string | null;
  headers: string[];
  rows: ParsedRow[];
}

const MAX_COLUMNS = 200;
const MAX_TEXT = 10_000;

/** Tout devient texte : les règles de l'API s'appliquent ensuite. */
function toCell(value: ExcelJS.CellValue): Cell {
  const read = readValue(value);
  if (read === null || read === undefined) {
    return null;
  }
  const text =
    read instanceof Date
      ? read.toISOString()
      : typeof read === 'boolean'
        ? read
          ? 'Oui'
          : 'Non'
        : String(read);
  return text.trim() === '' ? null : text.slice(0, MAX_TEXT);
}

export async function parseWorkbook(file: Buffer): Promise<ParsedSheet[]> {
  const clean = sanitizeWorkbook(file);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(clean as unknown as ArrayBuffer);
  } catch {
    throw new FileRefused(NOT_XLSX);
  }
  const families = new Map<string, string>();
  workbook.getWorksheet(META_SHEET)?.eachRow((row) => {
    const name = readValue(row.getCell(1).value);
    const id = readValue(row.getCell(2).value);
    if (typeof name === 'string' && typeof id === 'string') {
      families.set(name, id);
    }
  });

  const sheets: ParsedSheet[] = [];
  let total = 0;
  for (const sheet of workbook.worksheets) {
    if ([README_SHEET, LISTS_SHEET, META_SHEET].includes(sheet.name)) {
      continue;
    }
    const headers: string[] = [];
    const header = sheet.getRow(1);
    const width = Math.min(header.cellCount, MAX_COLUMNS);
    for (let column = 1; column <= width; column++) {
      headers.push(unescapeText(toCell(header.getCell(column).value) ?? ''));
    }
    // La colonne « Erreur » d'un fichier d'erreurs renvoyé est ignorée.
    const ignored = headers.findIndex(
      (text) => headerKey(text) === headerKey(ERROR_COLUMN),
    );
    const rows: ParsedRow[] = [];
    sheet.eachRow((row, line) => {
      if (line === 1) {
        return;
      }
      const cells = headers.map((_, i) =>
        i === ignored ? null : toCell(row.getCell(i + 1).value),
      );
      if (cells.some((cell) => cell !== null)) {
        rows.push({ line, cells });
      }
    });
    total += rows.length;
    if (total > MAX_ROWS) {
      throw new FileRefused(TOO_MANY_ROWS);
    }
    sheets.push({
      name: sheet.name,
      familyId: families.get(sheet.name) ?? null,
      headers,
      rows,
    });
  }
  if (!total) {
    throw new FileRefused('Le fichier ne contient aucune ligne à importer.');
  }
  return sheets;
}
