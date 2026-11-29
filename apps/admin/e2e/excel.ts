// Aides des tests Excel : jeton CSRF et remplissage d'un modèle.
import type { BrowserContext, Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { readFile } from 'node:fs/promises';

/** Voir products.spec.ts : /csrf est limité à 5 appels par minute. */
export async function stubCsrf(context: BrowserContext) {
  const csrfToken = 'e2e-jeton-csrf-fictif';
  await context.addCookies([
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' },
  ]);
  await context.route('**/api/admin/auth/csrf', (route) =>
    route.fulfill({
      json: { csrfToken },
      headers: {
        'access-control-allow-origin': 'http://localhost:3002',
        'access-control-allow-credentials': 'true',
      },
    }),
  );
}

/** Lance un téléchargement et renvoie son nom et son contenu. */
export async function downloaded(page: Page, click: () => Promise<void>) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    click(),
  ]);
  return {
    name: download.suggestedFilename(),
    content: await readFile((await download.path())!),
  };
}

export async function openWorkbook(content: Buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(content as unknown as ArrayBuffer);
  return workbook;
}

/** Remplit la ligne 2 de « Produits » : titres sans « (produit) ». */
export async function fill(
  content: Buffer,
  values: Record<string, string | number>,
) {
  const workbook = await openWorkbook(content);
  const sheet = workbook.getWorksheet('Produits')!;
  const headers = (sheet.getRow(1).values as string[]).slice(1);
  sheet.spliceRows(2, 1);
  for (const [label, value] of Object.entries(values)) {
    const at = headers.findIndex((header) => header.startsWith(`${label} (`));
    if (at < 0) {
      throw new Error(`Colonne absente : ${label}`);
    }
    sheet.getRow(2).getCell(at + 1).value = value;
  }
  return {
    name: 'accessoires.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
  };
}
