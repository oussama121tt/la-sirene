import { expect, test, type Page } from '@playwright/test';
import { SESSION_FILE } from './admin';

// Une seule page pour le fichier, avec la session partagée.
test.describe.configure({ mode: 'serial' });

let page: Page;
const violations: string[] = [];

const row = (name: string) => page.getByRole('listitem', { name, exact: true });

const names = () =>
  page
    .getByRole('tabpanel')
    .getByRole('listitem')
    .evaluateAll((items) => items.map((i) => i.getAttribute('aria-label')));

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ storageState: SESSION_FILE });
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await page.goto('/tableau-de-bord');
  // Menu tiroir sur mobile.
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name: 'Catégories' })
    .click();
  await expect(page).toHaveURL('/categories');
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.close();
});

test('créer, renommer, désactiver et réordonner', async () => {
  await page.getByRole('button', { name: 'Nouvelle catégorie' }).click();
  await page.getByLabel('Nom').fill('Pêche de nuit');
  await expect(page.getByLabel('Slug')).toHaveValue('peche-de-nuit');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(row('Pêche de nuit')).toContainText('0 produit');

  // Le nom en double s'affiche sous le champ.
  await page.getByRole('button', { name: 'Nouvelle catégorie' }).click();
  await page.getByLabel('Nom').fill('Surfcasting');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByLabel('Nom')).toHaveAttribute('aria-invalid', 'true');
  await expect(
    page.getByText('Une catégorie porte déjà ce nom à ce niveau.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();

  await page.getByRole('button', { name: 'Modifier Pêche de nuit' }).click();
  await page.getByLabel('Nom').fill('Pêche nocturne');
  // Renommer ne change pas le slug.
  await expect(page.getByLabel('Slug')).toHaveValue('peche-de-nuit');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(row('Pêche nocturne')).toBeVisible();

  const toggle = page.getByRole('switch', {
    name: 'Catégorie Pêche nocturne active',
  });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(row('Pêche nocturne')).toContainText('Inactive');

  // Interrupteur, Modifier et Supprimer sur une même ligne, 44 px chacun.
  const boxes = await Promise.all(
    [
      toggle,
      page.getByRole('button', { name: 'Modifier Pêche nocturne' }),
      page.getByRole('button', { name: 'Supprimer Pêche nocturne' }),
    ].map(async (control) => (await control.boundingBox())!),
  );
  for (const box of boxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y).toBeCloseTo(boxes[0].y, 0);
  }

  expect((await names()).slice(-2)).toEqual([
    'Chasse sous-marine',
    'Pêche nocturne',
  ]);
  await page.getByRole('button', { name: 'Monter Pêche nocturne' }).click();
  await expect
    .poll(async () => (await names()).slice(-2))
    .toEqual(['Pêche nocturne', 'Chasse sous-marine']);
});

test('supprimer une catégorie qui a des produits affiche le refus', async () => {
  await expect(row('Surfcasting')).toContainText('2 produits');
  await page.getByRole('button', { name: 'Supprimer Surfcasting' }).click();
  await page.getByRole('button', { name: 'Confirmer la suppression' }).click();

  const dialog = page.getByRole('dialog', { name: 'Supprimer la catégorie' });
  await expect(dialog.getByRole('alert')).toContainText(
    'Impossible de supprimer « Surfcasting » : elle contient 2 produits.',
  );
  await expect(
    dialog.getByRole('button', { name: 'Désactiver à la place' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(row('Surfcasting')).toContainText('Active');

  await page.getByRole('tab', { name: 'Familles' }).click();
  await expect(row('Cannes')).toContainText('2 produits');
  // Pas de défilement horizontal sur téléphone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

// Photo fabriquée dans le navigateur, plus grande que la limite de 2000 px.
async function makePhoto(color: string) {
  const data = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 2600;
    canvas.height = 1950;
    const context = canvas.getContext('2d')!;
    context.fillStyle = fill;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }, color);
  return {
    name: 'IMG_0001.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(data, 'base64'),
  };
}

// Vrai affichage : ni la CSP ni les en-têtes de l'API ne bloquent l'image.
const loaded = (locator: ReturnType<Page['getByRole']>) =>
  expect
    .poll(() =>
      locator.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);

test('ajouter, remplacer puis supprimer la photo d’une catégorie', async () => {
  await page.getByRole('tab', { name: 'Techniques' }).click();
  await page.getByRole('button', { name: 'Modifier Jigging' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier' });
  const input = dialog.locator('input[type="file"]');
  const current = dialog.getByRole('img', {
    name: 'Photo actuelle de la catégorie',
  });

  await input.setInputFiles(await makePhoto('#144e76'));
  await loaded(current);
  const first = await current.getAttribute('src');
  expect(first).toMatch(/\/media\/categories\/.+-400\.webp$/);

  await expect(
    dialog.getByRole('button', { name: 'Remplacer la photo' }),
  ).toBeVisible();
  // Aperçu centré, carré, au plus 240 px ; boutons de même largeur.
  const preview = (await current.boundingBox())!;
  const panel = (await dialog.boundingBox())!;
  expect(preview.width).toBeLessThanOrEqual(240);
  expect(preview.height).toBeCloseTo(preview.width, 0);
  expect(preview.x + preview.width / 2).toBeCloseTo(
    panel.x + panel.width / 2,
    0,
  );
  for (const name of ['Remplacer la photo', 'Supprimer la photo']) {
    const button = (await dialog.getByRole('button', { name }).boundingBox())!;
    expect(button.width).toBeCloseTo(preview.width, 0);
    expect(button.x).toBeCloseTo(preview.x, 0);
  }
  await expect(dialog.getByText('Aperçu dans la boutique')).toBeVisible();

  await input.setInputFiles(await makePhoto('#0d7b95'));
  await expect(current).not.toHaveAttribute('src', first!);
  await loaded(current);

  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const thumbnail = row('Jigging').getByTestId('thumbnail');
  await loaded(thumbnail);
  await expect(thumbnail).toHaveCSS('width', '40px');

  await page.getByRole('button', { name: 'Modifier Jigging' }).click();
  await dialog.getByRole('button', { name: 'Supprimer la photo' }).click();
  await dialog
    .getByRole('button', { name: 'Confirmer la suppression' })
    .click();
  await expect(current).toBeHidden();
  await expect(
    dialog.getByRole('button', { name: 'Ajouter une photo' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await expect(thumbnail).toBeHidden();
});
