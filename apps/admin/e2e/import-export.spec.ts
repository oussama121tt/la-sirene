// Import et export Excel, sur un écran de téléphone.
import { expect, test, type Page } from '@playwright/test';
import { E2E_SESSIONS, SESSION_FILE } from './admin';
import { downloaded, fill, openWorkbook, stubCsrf } from './excel';

test.describe.configure({ mode: 'serial' });

let page: Page;
const violations: string[] = [];

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: SESSION_FILE });
  await stubCsrf(context);
  page = await context.newPage();
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await page.goto('/tableau-de-bord');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name: 'Import / Export' })
    .click();
  await expect(page).toHaveURL('/import-export');
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.context().close();
});

const step = (number: number) =>
  page.getByRole('listitem', { name: new RegExp(`^Étape ${number} `) });

test('télécharger les exports', async () => {
  for (const [title, file] of [
    ['Catalogue', 'catalogue'],
    ['État du stock', 'stock'],
    ['Historique des mouvements', 'mouvements'],
  ]) {
    const result = await downloaded(page, () =>
      page.getByRole('button', { name: `Télécharger : ${title}` }).click(),
    );
    expect(result.name).toMatch(
      new RegExp(`^la-sirene-${file}-\\d{4}-\\d{2}-\\d{2}\\.xlsx$`),
    );
    expect((await openWorkbook(result.content)).worksheets.length).toBe(
      // Sept familles avec des produits, et la feuille cachée.
      file === 'catalogue' ? 8 : 1,
    );
  }
});

test('modèle, fichier avec une erreur, correction, import, produits', async () => {
  await page.getByLabel('Famille du modèle').selectOption({
    label: 'Accessoires',
  });
  const template = await downloaded(page, () =>
    step(1).getByRole('button', { name: 'Télécharger le modèle' }).click(),
  );
  expect(template.name).toContain('modele-accessoires');

  const values = {
    'Code produit': 'NOUVEAU-1',
    Nom: 'Support de plage importé',
    'Prix de vente': 'gratuit',
    Couleur: 'Bleu',
    Stock: 4,
  };
  const input = page.getByLabel(/^Fichier Excel/);
  await input.setInputFiles(await fill(template.content, values));

  await expect(step(3).getByText('Erreurs', { exact: true })).toBeVisible();
  await expect(step(3).locator('dd').last()).toContainText('1 erreur');
  const errors = page.getByRole('list', { name: 'Erreurs du fichier' });
  await expect(errors).toContainText('ligne 2');
  await expect(errors).toContainText('Prix de vente (variante) :');
  const importButton = step(4).getByRole('button', { name: 'Importer' });
  await expect(importButton).toBeDisabled();

  const report = await downloaded(page, () =>
    page
      .getByRole('button', { name: 'Télécharger le fichier avec les erreurs' })
      .click(),
  );
  const sheet = (await openWorkbook(report.content)).getWorksheet('Produits')!;
  expect((sheet.getRow(1).values as string[]).at(-1)).toBe('Erreur');

  await input.setInputFiles(
    await fill(template.content, { ...values, 'Prix de vente': '1 250,000' }),
  );
  await expect(step(3).locator('dd').first()).toContainText('1 produit');
  await expect(errors).toHaveCount(0);
  await expect(
    page.getByLabel('Mettre à jour le stock à partir du fichier'),
  ).not.toBeChecked();

  await importButton.click();
  const confirm = page.getByRole('dialog', { name: 'Confirmer l’import' });
  await expect(confirm).toContainText('1 produit à créer');
  await confirm.getByRole('button', { name: 'Confirmer l’import' }).click();
  await expect(step(5)).toContainText('Import terminé : 1 produit créé(s)');
  await expect(
    page.getByRole('list', { name: 'Derniers imports' }),
  ).toContainText('1 produit créé(s), 0 mis à jour');

  await step(5)
    .getByRole('link', { name: 'Voir les produits importés' })
    .click();
  const products = page.getByRole('list', { name: 'Produits' });
  await expect(products.getByRole('listitem')).toHaveCount(1);
  // Séparateur de milliers : espace insécable fine.
  await expect(products).toContainText('1 250,000 DT');
  await expect(
    page.getByRole('button', {
      name: 'Retirer le filtre Produits d’un import',
    }),
  ).toBeVisible();
});

test('PREPARATION exporte mais n’importe pas', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addCookies([
    {
      name: 'admin_session',
      value: E2E_SESSIONS.PREPARATION,
      domain: 'localhost',
      path: '/',
    },
  ]);
  const other = await context.newPage();
  await other.goto('/import-export');
  await expect(
    other.getByRole('button', { name: 'Télécharger : Catalogue' }),
  ).toBeVisible();
  await expect(
    other.getByRole('heading', { name: 'Importer', exact: true }),
  ).toHaveCount(0);
  await context.close();
});
