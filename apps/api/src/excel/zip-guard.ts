// Contrôle d'un fichier .xlsx AVANT toute bibliothèque : on lit nous-mêmes
// l'archive, on borne la taille décompressée, puis on reconstruit une archive
// neuve ne contenant que les données utiles. exceljs ne voit que celle-là.
import { crc32, inflateRawSync } from 'node:zlib';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_DECOMPRESSED_BYTES = 60 * 1024 * 1024;
export const MAX_ENTRIES = 200;
/** Lignes de données, hors en-tête. */
export const MAX_ROWS = 5000;
const MAX_CELLS = 600_000;

export class FileRefused extends Error {}

export const NOT_XLSX =
  'Fichier refusé : un classeur Excel (.xlsx) est attendu.';
export const TOO_BIG = 'Fichier trop gros : 5 Mo au maximum.';
const PROTECTED =
  'Fichier protégé par un mot de passe ou au format ancien (.xls) : enregistrez-le en .xlsx sans mot de passe.';
const BOMB =
  'Fichier refusé : son contenu décompressé est anormalement volumineux.';
export const TOO_MANY_ROWS = `Trop de lignes : ${MAX_ROWS} au maximum.`;

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

interface Entry {
  name: string;
  content: Buffer;
}

const refuse = (message: string): never => {
  throw new FileRefused(message);
};

/** Lit toutes les entrées, en refusant tout ce qui sort de l'ordinaire. */
export function readZip(
  file: Buffer,
  budget = MAX_DECOMPRESSED_BYTES,
): Entry[] {
  if (file.length > MAX_FILE_BYTES) {
    refuse(TOO_BIG);
  }
  if (file.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) {
    refuse(PROTECTED);
  }
  let end = -1;
  for (
    let at = file.length - 22;
    at >= Math.max(0, file.length - 22 - 0xffff);
    at--
  ) {
    if (file.readUInt32LE(at) === EOCD) {
      end = at;
      break;
    }
  }
  if (end < 0) {
    refuse(NOT_XLSX);
  }
  const count = file.readUInt16LE(end + 10);
  let at = file.readUInt32LE(end + 16);
  if (count === 0 || count > MAX_ENTRIES || at === 0xffffffff) {
    refuse(NOT_XLSX);
  }

  const entries: Entry[] = [];
  const names = new Set<string>();
  let left = budget;
  for (let i = 0; i < count; i++) {
    if (at + 46 > file.length || file.readUInt32LE(at) !== CENTRAL) {
      refuse(NOT_XLSX);
    }
    const flags = file.readUInt16LE(at + 8);
    const method = file.readUInt16LE(at + 10);
    const crc = file.readUInt32LE(at + 16);
    const compressed = file.readUInt32LE(at + 20);
    const size = file.readUInt32LE(at + 24);
    const nameLength = file.readUInt16LE(at + 28);
    const extra = file.readUInt16LE(at + 30);
    const comment = file.readUInt16LE(at + 32);
    const local = file.readUInt32LE(at + 42);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    at += 46 + nameLength + extra + comment;

    // Chiffrement, ZIP64, méthode inconnue ou nom en double : refusés.
    if (
      flags & 1 ||
      (method !== 0 && method !== 8) ||
      compressed === 0xffffffff ||
      size === 0xffffffff ||
      names.has(name)
    ) {
      refuse(NOT_XLSX);
    }
    names.add(name);
    if (size > left) {
      refuse(BOMB);
    }
    if (local + 30 > file.length || file.readUInt32LE(local) !== LOCAL) {
      refuse(NOT_XLSX);
    }
    const start =
      local +
      30 +
      file.readUInt16LE(local + 26) +
      file.readUInt16LE(local + 28);
    if (start + compressed > file.length) {
      refuse(NOT_XLSX);
    }
    const data = file.subarray(start, start + compressed);
    let content: Buffer = data;
    if (method === 8) {
      try {
        // Les tailles annoncées sont choisies par l'auteur : la vraie borne
        // est celle-ci.
        content = inflateRawSync(data, { maxOutputLength: left + 1 });
      } catch (error) {
        refuse(
          (error as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE'
            ? BOMB
            : NOT_XLSX,
        );
      }
    }
    if (content.length > left) {
      refuse(BOMB);
    }
    if (content.length !== size || crc32(content) !== crc) {
      refuse(NOT_XLSX);
    }
    left -= content.length;
    entries.push({ name, content });
  }
  return entries;
}

/** Archive neuve, sans compression : un seul lecteur possible. */
export function writeZip(entries: Entry[]): Buffer {
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const { name, content } of entries) {
    const bytes = Buffer.from(name, 'utf8');
    const crc = crc32(content);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(LOCAL, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(content.length, 18);
    header.writeUInt32LE(content.length, 22);
    header.writeUInt16LE(bytes.length, 26);
    files.push(header, bytes, content);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(content.length, 20);
    central.writeUInt32LE(content.length, 24);
    central.writeUInt16LE(bytes.length, 28);
    central.writeUInt32LE(offset, 42);
    directory.push(central, bytes);
    offset += 30 + bytes.length + content.length;
  }
  const table = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(EOCD, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(table.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, table, end]);
}

const KEPT =
  /^(\[Content_Types\]\.xml|_rels\/\.rels|xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/styles\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet\d+\.xml)$/;

/**
 * Ne garde d'une feuille que ses cellules. Plus de formules, de validations,
 * de cellules fusionnées ni de liens : exceljs les développerait en mémoire.
 */
function cellsOnly(xml: string): string {
  const root = /<worksheet\b[^>]*>/.exec(xml)?.[0];
  if (!root) {
    return refuse(NOT_XLSX);
  }
  const data = /<sheetData\b[^>]*?(\/>|>[\s\S]*?<\/sheetData>)/.exec(xml)?.[0];
  const clean = (data ?? '<sheetData/>')
    // La valeur calculée reste ; la formule disparaît.
    .replace(/<f\b[^>]*\/>/g, '')
    .replace(/<f\b[^>]*>[\s\S]*?<\/f>/g, '');

  let rows = 0;
  for (const _ of clean.matchAll(/<row\b/g)) {
    if (++rows > MAX_ROWS + 1) {
      // L'en-tête en plus des données ; les lignes vides comptent aussi.
      refuse(TOO_MANY_ROWS);
    }
  }
  let cells = 0;
  for (const _ of clean.matchAll(/<c\b/g)) {
    if (++cells > MAX_CELLS) {
      refuse(BOMB);
    }
  }
  // Au-delà de la colonne ZZ, ce n'est plus un fichier du catalogue.
  if (/<c\b[^>]*\br="[A-Z]{3,}\d/.test(clean)) {
    refuse(NOT_XLSX);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${root}${clean}</worksheet>`;
}

/** Vérifie qu'il s'agit d'un classeur, puis le réduit à ses données. */
export function sanitizeWorkbook(file: Buffer): Buffer {
  const entries = readZip(file);
  const types = entries.find((entry) => entry.name === '[Content_Types].xml');
  if (
    !types ||
    !entries.some((entry) => entry.name === 'xl/workbook.xml') ||
    !types.content.includes('spreadsheetml.sheet.main+xml') ||
    types.content.includes('macroEnabled')
  ) {
    refuse(NOT_XLSX);
  }
  return writeZip(
    entries
      .filter((entry) => KEPT.test(entry.name))
      .map(({ name, content }) => {
        let xml = content.toString('utf8');
        // Aucune déclaration d'entités : pas d'expansion piégée.
        if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
          refuse(NOT_XLSX);
        }
        if (name.startsWith('xl/worksheets/')) {
          xml = cellsOnly(xml);
        } else if (name === 'xl/workbook.xml') {
          // Les noms définis couvrent parfois des millions de cellules.
          xml = xml.replace(
            /<definedNames\b[^>]*?(\/>|>[\s\S]*?<\/definedNames>)/g,
            '',
          );
        }
        return { name, content: Buffer.from(xml, 'utf8') };
      }),
  );
}
