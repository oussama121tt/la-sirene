// Formulaires complets dès la création, sur un écran de téléphone. Joué en
// dernier : il ajoute des données que les autres tests n'attendent pas.
import { expect, test, type Page } from '@playwright/test';
import { SESSION_FILE } from './admin';
import { stubCsrf } from './excel';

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
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.context().close();
});

const heading = (name: string) => page.getByRole('heading', { level: 1, name });
const section = (name: string) =>
  page.getByRole('button', { name, exact: true });

async function openSection(name: string) {
  if ((await section(name).getAttribute('aria-expanded')) !== 'true') {
    await section(name).click();
  }
}

async function menu(name: string) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name })
    .click();
}

/** Photo fabriquée dans le navigateur, d'une couleur donnée. */
async function makePhoto(color: string, name: string) {
  const data = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = fill;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }, color);
  return {
    name,
    mimeType: 'image/jpeg',
    buffer: Buffer.from(data, 'base64'),
  };
}

async function openCreator(name: string) {
  await menu('Produits');
  await page.getByRole('link', { name: 'Nouveau produit' }).click();
  await expect(heading('Nouveau produit')).toBeVisible();
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await openSection('Catégories');
  await page.getByRole('radio', { name: 'Cannes', exact: true }).check();
}

const variantCard = (n: number) =>
  page.getByRole('listitem', { name: `Variante ${n}`, exact: true });

async function fillVariant(
  n: number,
  length: string,
  price: string,
  stock: string,
) {
  const card = variantCard(n);
  await card.getByLabel(/^Longueur/).fill(length);
  await card.getByLabel('Prix de vente (DT)').fill(price);
  await card.getByLabel('Stock initial').fill(stock);
}

test('un produit complet à trois variantes et deux photos, en une fois', async () => {
  await openCreator('Canne complète e2e');
  await openSection('Photos');
  await page
    .locator('#section-photos input[type="file"]')
    .setInputFiles([
      await makePhoto('#0d7b95', 'premiere.jpg'),
      await makePhoto('#144e76', 'seconde.jpg'),
    ]);
  await expect(page.getByText('2 / 10 photos')).toBeVisible();
  // L'ordre choisi est celui de l'envoi : la seconde devient la première.
  await page
    .getByRole('button', { name: 'Déplacer la photo 2 vers la gauche' })
    .click();

  // Les caractéristiques apparaissent dès que la famille est choisie.
  await openSection('Caractéristiques');
  await page.getByLabel(/^Matériau/).selectOption({ label: 'Carbone' });

  await openSection('Prix et stock');
  await page.getByRole('button', { name: 'Ajouter des déclinaisons' }).click();
  await fillVariant(1, '4,20', '120,000', '5');
  await page.getByRole('button', { name: 'Ajouter une variante' }).click();
  await fillVariant(2, '4,50', '130,000', '2');
  await page.getByRole('button', { name: 'Ajouter une variante' }).click();
  await fillVariant(3, '4,80', '140,000', '0');

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();

  // La fiche continue, à l'adresse du produit, sans rechargement.
  await expect(page).toHaveURL(/\/produits\/[a-z0-9]+$/);
  await expect(heading('Canne complète e2e')).toBeVisible();
  await expect(page.getByText('Brouillon', { exact: true })).toBeVisible();
  await openSection('Photos');
  await expect(page.getByText('2 / 10 photos')).toBeVisible();
  await openSection('Prix et stock');
  for (const length of ['4,20 m', '4,50 m', '4,80 m']) {
    await expect(page.getByText(length).first()).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test('une erreur sur une variante s’affiche à sa place, sans perdre la saisie', async () => {
  await openCreator('Canne erreur e2e');
  await openSection('Prix et stock');
  await page.getByRole('button', { name: 'Ajouter des déclinaisons' }).click();
  await fillVariant(1, '4,20', '120,000', '1');
  await page.getByRole('button', { name: 'Ajouter une variante' }).click();
  await fillVariant(2, '4,50', 'abc', '3');

  await page.getByRole('button', { name: 'Enregistrer et publier' }).click();

  // Rien n'est créé : on reste sur le formulaire, l'erreur sous le bon champ.
  await expect(page).toHaveURL('/produits/nouveau');
  await expect(
    variantCard(2)
      .getByText(/montant|nombre|prix/i)
      .first(),
  ).toBeVisible();
  await expect(variantCard(1).getByLabel('Prix de vente (DT)')).toHaveValue(
    '120,000',
  );
  await expect(variantCard(2).getByLabel('Stock initial')).toHaveValue('3');
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue(
    'Canne erreur e2e',
  );

  // Corrigée, la même saisie s'enregistre ; la publication dit ce qui manque.
  await variantCard(2).getByLabel('Prix de vente (DT)').fill('130,000');
  await page.getByRole('button', { name: 'Enregistrer et publier' }).click();
  await expect(page).toHaveURL(/\/produits\/[a-z0-9]+$/);
  await expect(heading('Canne erreur e2e')).toBeVisible();
  const missing = page.getByRole('dialog', { name: 'Avant de publier' });
  await expect(missing).toBeVisible();
  await expect(missing).toContainText('photo');
  await page.keyboard.press('Escape');
});

test('une photo en échec : le produit reste créé, « Réessayer » la renvoie', async () => {
  let attempts = 0;
  await page.route('**/api/admin/products/*/images', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.abort('connectionreset');
    } else {
      await route.continue();
    }
  });
  await openCreator('Canne photo e2e');
  await openSection('Photos');
  await page
    .locator('#section-photos input[type="file"]')
    .setInputFiles(await makePhoto('#f59e0b', 'orange.jpg'));
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();

  await expect(page).toHaveURL(/\/produits\/[a-z0-9]+$/);
  await expect(page.getByText(/Le produit est créé, mais/)).toBeVisible();
  await expect(page.getByText('Échec de l’envoi')).toBeVisible();
  await page.getByRole('button', { name: 'Réessayer la photo 1' }).click();
  await expect(page.getByText('Envoyée', { exact: true })).toBeVisible();
  expect(attempts).toBe(2);

  await page
    .getByRole('button', { name: 'Ouvrir la fiche du produit' })
    .click();
  await expect(heading('Canne photo e2e')).toBeVisible();
  await openSection('Photos');
  await expect(page.getByText('1 / 10 photos')).toBeVisible();
  await page.unroute('**/api/admin/products/*/images');
});

test('une marque se crée avec son logo', async () => {
  await menu('Marques');
  await page.getByRole('button', { name: 'Nouvelle marque' }).click();
  const panel = page.getByRole('dialog', { name: 'Nouvelle marque' });
  await expect(panel.getByText('après l’enregistrement')).toHaveCount(0);
  await panel.getByLabel('Nom', { exact: true }).fill('Marque logo e2e');
  await panel
    .locator('input[type="file"]')
    .setInputFiles(await makePhoto('#144e76', 'logo.jpg'));
  await expect(panel.getByAltText('Aperçu le logo')).toBeVisible();
  await panel.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(panel).toBeHidden();
  const row = page
    .getByRole('main')
    .getByRole('listitem', { name: 'Marque logo e2e', exact: true });
  await expect(row).toBeVisible();
  await expect(row.getByTestId('logo')).toBeVisible();
});

test('une famille se crée avec deux caractéristiques', async () => {
  await menu('Catégories');
  await page.getByRole('tab', { name: 'Familles' }).click();
  await page.getByRole('button', { name: 'Nouvelle catégorie' }).click();
  const panel = page.getByRole('dialog', { name: 'Nouvelle catégorie' });
  await panel.getByLabel('Nom', { exact: true }).fill('Moulinets e2e');
  await expect(panel.getByLabel('Type')).toHaveValue('FAMILY');

  await panel
    .getByRole('button', { name: 'Ajouter une caractéristique' })
    .click();
  await panel
    .getByRole('button', { name: 'Ajouter une caractéristique' })
    .click();
  const first = panel.getByRole('group', { name: 'Caractéristique 1' });
  await first.getByLabel('Libellé').fill('Rapport e2e');
  const second = panel.getByRole('group', { name: 'Caractéristique 2' });
  await second.getByLabel('Libellé').fill('Poids e2e');
  await second.getByLabel('Type').selectOption('NUMBER');
  await second.getByLabel('Se saisit').selectOption('VARIANT');
  await panel.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(panel).toBeHidden();
  await page
    .getByRole('link', { name: 'Caractéristiques de Moulinets e2e' })
    .click();
  await expect(heading('Caractéristiques')).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: 'Rapport e2e' }),
  ).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Poids e2e' })).toBeVisible();
});
