import { expect, test, type Page, type Locator } from '@playwright/test';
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
    'Egging (calamar)',
    'Pêche nocturne',
  ]);
  await page.getByRole('button', { name: 'Monter Pêche nocturne' }).click();
  await expect
    .poll(async () => (await names()).slice(-2))
    .toEqual(['Pêche nocturne', 'Egging (calamar)']);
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
  await expect(row('Cannes')).toContainText('5 produits');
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

// Navigation par le menu : aucun rechargement, donc un seul jeton CSRF.
async function menu(name: string) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name })
    .click();
}

test('créer une marque avec son logo', async () => {
  await menu('Marques');
  await page.getByRole('button', { name: 'Nouvelle marque' }).click();
  await page.getByLabel('Nom').fill('Marque Bout en Bout');
  await expect(page.getByLabel('Slug')).toHaveValue('marque-bout-en-bout');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(row('Marque Bout en Bout')).toContainText('0 produit');

  await page
    .getByRole('button', { name: 'Modifier Marque Bout en Bout' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Modifier la marque' });
  await dialog
    .locator('input[type="file"]')
    .setInputFiles(await makePhoto('#144e76'));
  await loaded(dialog.getByRole('img', { name: 'Logo actuel de la marque' }));
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await loaded(row('Marque Bout en Bout').getByTestId('logo'));

  await page.getByLabel('Rechercher une marque').fill('bout en');
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

test('caractéristiques de Cannes : ajout, ordre et refus', async () => {
  await menu('Catégories');
  await page.getByRole('tab', { name: 'Familles' }).click();
  await page.getByRole('link', { name: 'Caractéristiques de Cannes' }).click();
  await expect(row('Matériau')).toContainText('Un choix');

  await page.getByRole('button', { name: 'Nouvelle caractéristique' }).click();
  const create = page.getByRole('dialog', {
    name: 'Nouvelle caractéristique',
  });
  await create.getByLabel('Libellé').fill('Action');
  await create.getByLabel('Type').selectOption('SELECT');
  // Seuls les champs utiles au type sont affichés.
  await expect(create.getByLabel('Minimum')).toHaveCount(0);
  for (const option of ['Pointe', 'Semi-parabolique', 'Parabolique']) {
    await create.getByLabel('Nouvelle option').fill(option);
    await create.getByLabel('Nouvelle option').press('Enter');
  }
  await create
    .getByRole('button', { name: 'Monter l’option Parabolique' })
    .click();
  // Zone touchable du bouton « × ».
  const remove = await create
    .getByRole('button', { name: 'Retirer l’option Pointe' })
    .boundingBox();
  expect(Math.round(remove!.width)).toBeGreaterThanOrEqual(44);
  expect(Math.round(remove!.height)).toBeGreaterThanOrEqual(44);
  // L'aide explique le choix sélectionné.
  await expect(create).toContainText(
    'Sur le produit : la même valeur pour toutes les variantes.',
  );
  await create.getByLabel('Se saisit').selectOption('VARIANT');
  await expect(create).toContainText(
    'Sur la variante : la valeur change d’un modèle à l’autre.',
  );
  await create.getByLabel('Se saisit').selectOption('PRODUCT');
  await create.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(row('Action')).toContainText('Un choix');

  // L'ordre des options est conservé.
  await page.getByRole('button', { name: 'Modifier Action' }).click();
  await expect(page.getByLabel('Nom de l’option 2')).toHaveValue('Parabolique');
  await page.getByRole('button', { name: 'Fermer' }).click();

  // Les flèches réordonnent les caractéristiques.
  const order = () =>
    page
      .getByRole('main')
      .getByRole('listitem')
      .evaluateAll((items) => items.map((i) => i.getAttribute('aria-label')));
  expect((await order()).slice(-2)).toEqual(['Poids', 'Action']);
  await page.getByRole('button', { name: 'Monter Action' }).click();
  await expect
    .poll(async () => (await order()).slice(-2))
    .toEqual(['Action', 'Poids']);

  // « Matériau » est utilisé par les cannes de démonstration.
  await page.getByRole('button', { name: 'Modifier Matériau' }).click();
  const edit = page.getByRole('dialog', {
    name: 'Modifier la caractéristique',
  });
  await edit.getByLabel('Type').selectOption('TEXT');
  await edit.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(edit.getByRole('alert')).toContainText(
    'Impossible de changer le type de « Matériau » : 4 produits l’utilisent.',
  );
});

test('avertit sur téléphone avant de masquer une marque ou une famille', async () => {
  await page.keyboard.press('Escape');
  const messages: string[] = [];
  /** Bascule, répond à la confirmation et renvoie son texte. */
  async function toggle(control: Locator, accept: boolean) {
    page.once('dialog', async (dialog) => {
      messages.push(dialog.message());
      await (accept ? dialog.accept() : dialog.dismiss());
    });
    await control.click();
  }

  await menu('Marques');
  // Les produits publiés d'Akami dans le catalogue de démonstration.
  const brand = page.getByRole('switch', { name: 'Marque Akami active' });
  await toggle(brand, false);
  await expect(brand).toBeChecked();
  await toggle(brand, true);
  await expect(brand).not.toBeChecked();
  // La réactivation ne demande rien, et rend l'état de départ.
  await brand.click();
  await expect(brand).toBeChecked();

  await menu('Catégories');
  await page.getByRole('tab', { name: 'Familles' }).click();
  const family = page.getByRole('switch', { name: 'Catégorie Leurres active' });
  await toggle(family, false);
  await expect(family).toBeChecked();

  expect(messages).toEqual([
    '9 produits publiés de cette marque seront masqués de la boutique. Continuer ?',
    '9 produits publiés de cette marque seront masqués de la boutique. Continuer ?',
    '5 produits publiés de cette catégorie seront masqués de la boutique. Continuer ?',
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
