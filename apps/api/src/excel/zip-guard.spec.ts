// Contrôle des fichiers avant exceljs : archives piégées et faux classeurs.
import ExcelJS from 'exceljs';
import { crc32, deflateRawSync } from 'node:zlib';
import { parseWorkbook } from './parse.js';
import {
  MAX_FILE_BYTES,
  readZip,
  sanitizeWorkbook,
  writeZip,
} from './zip-guard.js';

const TYPES =
  '<?xml version="1.0"?><Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>';

const entry = (name: string, content: string) => ({
  name,
  content: Buffer.from(content),
});

/** Archive d'une entrée compressée, avec une taille annoncée au choix. */
function deflated(name: string, content: Buffer, declared = content.length) {
  const data = deflateRawSync(content);
  const bytes = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(bytes.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(crc32(content), 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(declared, 24);
  central.writeUInt16LE(bytes.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + bytes.length, 12);
  end.writeUInt32LE(30 + bytes.length + data.length, 16);
  return Buffer.concat([local, bytes, data, central, bytes, end]);
}

describe('contrôle des fichiers .xlsx', () => {
  it('refuse ce qui n’est pas un classeur', () => {
    expect(() => sanitizeWorkbook(Buffer.from('nom;prix\na;1'))).toThrow(
      'un classeur Excel (.xlsx) est attendu',
    );
    // Une archive ZIP sans la structure d'un classeur.
    expect(() =>
      sanitizeWorkbook(writeZip([entry('a.txt', 'bonjour')])),
    ).toThrow('un classeur Excel');
    // Un classeur à macros.
    expect(() =>
      sanitizeWorkbook(
        writeZip([
          entry(
            '[Content_Types].xml',
            TYPES.replace('sheet.main', 'sheet.macroEnabled.main') +
              'spreadsheetml.sheet.main+xml',
          ),
          entry('xl/workbook.xml', '<workbook/>'),
        ]),
      ),
    ).toThrow('un classeur Excel');
  });

  it('explique un fichier protégé ou au format .xls', () => {
    expect(() =>
      sanitizeWorkbook(
        Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
      ),
    ).toThrow('mot de passe');
  });

  it('refuse plus de 5 Mo', () => {
    expect(() => sanitizeWorkbook(Buffer.alloc(MAX_FILE_BYTES + 1))).toThrow(
      '5 Mo',
    );
  });

  it('refuse une archive piégée, annoncée ou non', () => {
    const bomb = Buffer.alloc(70 * 1024 * 1024);
    // 70 Mo qui tiennent dans quelques dizaines de ko.
    const honest = deflated('xl/workbook.xml', bomb);
    expect(honest.length).toBeLessThan(200_000);
    expect(() => readZip(honest)).toThrow('anormalement volumineux');
    // La taille annoncée ment : la vraie borne est à la décompression.
    expect(() => readZip(deflated('xl/workbook.xml', bomb, 10))).toThrow(
      'anormalement volumineux',
    );
    expect(() => readZip(deflated('a', Buffer.from('abcdef'), 3))).toThrow(
      'un classeur Excel',
    );
  });

  it('refuse les déclarations d’entités', () => {
    expect(() =>
      sanitizeWorkbook(
        writeZip([
          entry('[Content_Types].xml', TYPES),
          entry('xl/workbook.xml', '<!DOCTYPE x><workbook/>'),
        ]),
      ),
    ).toThrow('un classeur Excel');
  });

  async function workbook(fill: (sheet: ExcelJS.Worksheet) => void) {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Produits');
    fill(sheet);
    return Buffer.from(await book.xlsx.writeBuffer());
  }

  it('lit les valeurs sans formule, validation ni cellules fusionnées', async () => {
    const file = await workbook((sheet) => {
      sheet.addRow(['A', 'B', 'C']);
      sheet.addRow([
        { formula: '1+1', result: 2 },
        { formula: 'HYPERLINK("http://example.com")' },
        { text: 'lien', hyperlink: 'http://example.com' },
      ]);
      sheet.mergeCells('A5:C9');
    });
    const clean = sanitizeWorkbook(file);
    const xml = readZip(clean)
      .filter((part) => part.name.startsWith('xl/worksheets/'))
      .map((part) => part.content.toString())
      .join('');
    expect(xml).not.toContain('<f');
    expect(xml).not.toContain('mergeCell');
    expect(xml).not.toContain('HYPERLINK');

    const [sheet] = await parseWorkbook(file);
    // La valeur calculée est gardée ; la formule sans résultat est vide.
    expect(sheet.rows[0].cells).toEqual(['2', null, 'lien']);
  });

  it('refuse plus de 5 000 lignes', async () => {
    const file = await workbook((sheet) => {
      for (let i = 0; i < 5002; i++) {
        sheet.addRow([i]);
      }
    });
    await expect(parseWorkbook(file)).rejects.toThrow('5000 au maximum');
  });
});
