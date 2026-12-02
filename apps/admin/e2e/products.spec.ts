// Écrans produits, sur un écran de téléphone.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { E2E_SESSIONS, SESSION_FILE } from './admin';

test.describe.configure({ mode: 'serial' });

let page: Page;
const violations: string[] = [];

/**
 * /csrf est limité à 5 appels par minute et chaque page rechargée en demande
 * un : on lui répond ici avec un jeton que l'API vérifie comme d'habitude
 * (cookie et en-tête identiques).
 */
async function stubCsrf(context: BrowserContext) {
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

function watch(target: Page) {
  target.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: SESSION_FILE });
  await stubCsrf(context);
  page = await context.newPage();
  watch(page);
  await page.goto('/tableau-de-bord');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name: 'Produits' })
    .click();
  await expect(page).toHaveURL('/produits');
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.context().close();
});

const heading = (name: string) => page.getByRole('heading', { level: 1, name });
const dialog = (name: string) => page.getByRole('dialog', { name });
const section = (name: string) =>
  page.getByRole('button', { name, exact: true });

/** Ouvre une section de la fiche (accordéon), si elle est fermée. */
async function openSection(name: string) {
  if ((await section(name).getAttribute('aria-expanded')) !== 'true') {
    await section(name).click();
  }
}

const bar = () => page.getByRole('status').filter({ hasText: /Enregistr|non/ });

async function save() {
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(bar()).toHaveText('Enregistré');
}

async function backToList() {
  await page.getByRole('button', { name: /Retour/ }).click();
  await expect(heading('Produits')).toBeVisible();
}

async function createDraft(name: string, family = 'Cannes') {
  await page.getByRole('link', { name: 'Nouveau produit' }).click();
  await expect(heading('Nouveau produit')).toBeVisible();
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await openSection('Catégories');
  await page.getByRole('radio', { name: family, exact: true }).check();
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();
  await expect(heading(name)).toBeVisible();
  await expect(page).toHaveURL(/\/produits\/[a-z0-9]+$/);
}

/** Photo fabriquée dans le navigateur. */
async function makePhoto() {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#0d7b95';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  return {
    name: 'a.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(data, 'base64'),
  };
}

async function addPhoto() {
  await openSection('Photos');
  await page
    .locator('#section-photos input[type="file"]')
    .setInputFiles(await makePhoto());
  await expect(page.getByText('1 / 10 photos')).toBeVisible();
}

test('créer un brouillon avec un nom et une famille', async () => {
  await createDraft('Canne de pêche e2e');

  await expect(page.getByText('Brouillon', { exact: true })).toBeVisible();
  // Accordéons : la première section seule est ouverte.
  await expect(section('Informations')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(section('Photos')).toHaveAttribute('aria-expanded', 'false');
  await expect(bar()).toHaveText('Enregistré');
});

test('publication refusée : chaque manque mène à sa section', async () => {
  const publish = () =>
    page.getByRole('button', { name: 'Publier', exact: true }).click();
  await publish();
  const missing = dialog('Avant de publier');
  await expect(missing).toContainText('Ajoutez au moins une photo.');
  await missing
    .getByRole('button', { name: 'Ajoutez au moins une photo.' })
    .click();
  await expect(section('Photos')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#section-photos')).toBeFocused();

  await publish();
  await missing
    .getByRole('button', { name: /prix de vente manquant/i })
    .click();
  await expect(page.getByLabel('Prix de vente (DT)')).toBeFocused();
  await expect(page.getByLabel('Prix de vente (DT)')).toBeInViewport();
});

test('compléter puis publier', async () => {
  await openSection('Catégories');
  await page.getByRole('checkbox', { name: 'Surfcasting' }).check();
  await addPhoto();
  await openSection('Caractéristiques');
  await page.getByLabel('Matériau').selectOption({ label: 'Carbone' });
  await page.getByLabel('Longueur').fill('4,20');
  await openSection('Prix et stock');
  const price = page.getByLabel('Prix de vente (DT)');
  await expect(price).toHaveAttribute('inputmode', 'decimal');

  // Une erreur de l'API s'affiche sous son champ.
  await price.fill('0');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(price).toHaveAttribute('aria-invalid', 'true');
  await expect(price).toBeFocused();
  await expect(bar()).toHaveText('Modifications non enregistrées');

  await price.fill('189,900');
  await page.getByLabel('Prix d’achat (DT, facultatif)').fill('120,000');
  await expect(page.getByText('Marge : 69,900 DT, soit 36,8 %')).toBeVisible();
  await save();

  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  await expect(page.getByText('Publié', { exact: true })).toBeVisible();
  await backToList();
  await expect(
    page.getByRole('listitem', { name: 'Canne de pêche e2e' }),
  ).toContainText('189,900 DT');
});

test('canne à trois variantes : ordre et désactivation', async () => {
  await createDraft('Canne trois longueurs');
  await openSection('Caractéristiques');
  await page.getByLabel('Longueur').fill('4,20');
  await openSection('Prix et stock');
  await page.getByLabel('Prix de vente (DT)').fill('189,900');
  await save();

  const add = async (button: string, length: string, amount: string) => {
    await page.getByRole('button', { name: button }).click();
    const panel = dialog('Nouvelle variante');
    await panel.getByLabel('Longueur').fill(length);
    await panel.getByLabel('Prix de vente (DT)').fill(amount);
    await panel.getByLabel('Stock initial').fill('2');
    await panel
      .getByRole('button', { name: 'Enregistrer la variante' })
      .click();
    await expect(panel).toBeHidden();
  };
  await add('Ajouter des déclinaisons', '4,50', '209,500');
  await add('Ajouter une variante', '4,80', '229');

  const variants = page.getByRole('list', { name: 'Variantes' });
  const order = () =>
    variants
      .getByRole('listitem')
      .evaluateAll((items) => items.map((i) => i.getAttribute('aria-label')));
  await expect.poll(order).toEqual(['4,20 m', '4,50 m', '4,80 m']);
  await expect(
    variants.getByRole('listitem', { name: '4,50 m' }),
  ).toContainText('Stock bas');

  await page.getByRole('button', { name: 'Monter la variante 4,80 m' }).click();
  await expect.poll(order).toEqual(['4,20 m', '4,80 m', '4,50 m']);

  const active = page.getByRole('switch', { name: 'Variante 4,50 m active' });
  await active.click();
  await expect(active).toHaveAttribute('aria-checked', 'false');

  await backToList();
  await expect(
    page.getByRole('listitem', { name: 'Canne trois longueurs' }),
  ).toContainText('de 189,900 à 229,000 DT');
});

test('une variante unique désactivée peut être réactivée', async () => {
  await createDraft('Canne à réactiver');
  const addVariant = async (button: string, length: string) => {
    await openSection('Prix et stock');
    await page.getByRole('button', { name: button }).click();
    const panel = dialog('Nouvelle variante');
    await panel.getByLabel('Longueur').fill(length);
    await panel
      .getByRole('button', { name: 'Enregistrer la variante' })
      .click();
    await expect(panel).toBeHidden();
  };
  await openSection('Caractéristiques');
  await page.getByLabel('Longueur').fill('1');
  await addVariant('Ajouter des déclinaisons', '2');

  const first = page.getByRole('switch', { name: 'Variante 1,00 m active' });
  await first.click();
  await expect(first).toHaveAttribute('aria-checked', 'false');
  await page
    .getByRole('button', { name: 'Supprimer la variante 2,00 m' })
    .click();
  await dialog('Supprimer la variante')
    .getByRole('button', { name: 'Confirmer la suppression' })
    .click();

  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  await dialog('Avant de publier')
    .getByRole('button', { name: /réactivez-le/ })
    .click();
  const reactivate = page.getByRole('button', { name: 'Réactiver' });
  await expect(reactivate).toBeFocused();
  await reactivate.click();
  await expect(reactivate).toHaveCount(0);
  await backToList();
});

test('changer de famille : la confirmation liste les valeurs perdues', async () => {
  // Plusieurs variantes qui deviendraient identiques : refusé.
  await page
    .getByRole('link', { name: 'Modifier Canne trois longueurs' })
    .click();
  await openSection('Catégories');
  await page.getByRole('radio', { name: 'Moulinets' }).click();
  const confirm = dialog('Changer de famille');
  await expect(confirm).toContainText('deviendraient identiques');
  await expect(
    confirm.getByRole('button', { name: 'Changer de famille' }),
  ).toHaveCount(0);
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  await backToList();

  await createDraft('Canne à reclasser');
  await openSection('Caractéristiques');
  await page.getByLabel('Matériau').selectOption({ label: 'Carbone' });
  await page.getByLabel('Longueur').fill('3,60');
  await openSection('Catégories');
  // Les saisies sont enregistrées avant l'aperçu.
  await page.getByRole('radio', { name: 'Moulinets' }).click();
  await expect(confirm.getByRole('listitem')).toHaveText([
    'Matériau : Carbone',
    'Longueur : 3,60 m',
  ]);
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  await expect(
    page.getByRole('radio', { name: 'Cannes', exact: true }),
  ).toBeChecked();

  await page.getByRole('radio', { name: 'Moulinets' }).click();
  await confirm.getByRole('button', { name: 'Changer de famille' }).click();
  await expect(page.getByRole('radio', { name: 'Moulinets' })).toBeChecked();
  await openSection('Caractéristiques');
  await expect(page.getByLabel('Matériau')).toHaveCount(0);
  await expect(page.getByLabel('Taille')).toBeVisible();
});

test('quitter sans enregistrer demande confirmation', async () => {
  await openSection('Informations');
  const name = page.getByLabel('Nom', { exact: true });
  await name.fill('Nom pas encore enregistré');
  await expect(bar()).toHaveText('Modifications non enregistrées');
  const url = page.url();

  const questions: string[] = [];
  const refuse = () =>
    page.once('dialog', (box) => {
      questions.push(box.message());
      void box.dismiss();
    });

  // Lien interne.
  refuse();
  await page.getByRole('button', { name: /Retour/ }).click();
  await expect(page).toHaveURL(url);
  // Retour arrière.
  refuse();
  await page.evaluate(() => window.history.back());
  await expect.poll(() => questions.length).toBe(2);
  await expect(page).toHaveURL(url);
  await expect(name).toHaveValue('Nom pas encore enregistré');
  // Fermeture de l'onglet.
  expect(
    await page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ),
  ).toBe(true);
  expect(questions[0]).toContain('ne sont pas enregistrées');

  page.once('dialog', (box) => void box.accept());
  await backToList();
});

test('conflit entre deux sessions : message et Recharger', async ({
  browser,
}) => {
  await page.getByRole('link', { name: 'Modifier Canne à reclasser' }).click();
  await openSection('Informations');
  const description = page.getByLabel('Description courte');
  await expect(description).toBeVisible();

  const context = await browser.newContext({
    storageState: SESSION_FILE,
    viewport: { width: 390, height: 844 },
  });
  await stubCsrf(context);
  const other = await context.newPage();
  watch(other);
  await other.goto(page.url());
  await other.getByLabel('Nom', { exact: true }).fill('Renommé ailleurs');
  await other.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(
    other.getByRole('heading', { name: 'Renommé ailleurs' }),
  ).toBeVisible();
  await context.close();

  await description.fill('Ma saisie');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'quelqu’un d’autre' }),
  ).toBeVisible();
  // Rien n'est perdu tant qu'on n'a pas rechargé.
  await expect(description).toHaveValue('Ma saisie');
  await expect(heading('Canne à reclasser')).toBeVisible();

  await page.getByRole('button', { name: 'Recharger' }).click();
  await expect(heading('Renommé ailleurs')).toBeVisible();
  await expect(description).toHaveValue('');
  await expect(bar()).toHaveText('Enregistré');
});

test('dupliquer, archiver, remettre en brouillon, supprimer', async () => {
  await backToList();
  await page
    .getByRole('button', { name: 'Dupliquer Canne de pêche e2e' })
    .click();
  await expect(heading('Canne de pêche e2e (copie)')).toBeVisible();
  await expect(page.getByText('Brouillon', { exact: true })).toBeVisible();

  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  await click('Publier');
  await expect(page.getByText('Publié', { exact: true })).toBeVisible();
  await click('Archiver');
  await expect(page.getByText('Archivé', { exact: true })).toBeVisible();
  await click('Remettre en brouillon');
  await expect(page.getByText('Brouillon', { exact: true })).toBeVisible();
  await click('Supprimer');
  await dialog('Supprimer le brouillon')
    .getByRole('button', { name: 'Confirmer la suppression' })
    .click();
  await expect(page).toHaveURL('/produits');
  await expect(
    page.getByRole('listitem', { name: 'Canne de pêche e2e (copie)' }),
  ).toHaveCount(0);

  // Archivage depuis la liste.
  await page
    .getByRole('button', { name: 'Archiver Canne de pêche e2e' })
    .click();
  await dialog('Archiver le produit')
    .getByRole('button', { name: 'Confirmer l’archivage' })
    .click();
  await expect(
    page.getByRole('listitem', { name: 'Canne de pêche e2e', exact: true }),
  ).toContainText('Archivé');
});

test('liste : recherche, filtre stock bas et retour arrière', async () => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/admin/products?')) {
      requests.push(request.url());
    }
  });
  const items = page.getByRole('list', { name: 'Produits' });
  await page.getByLabel(/^Rechercher/).pressSequentially('peche', {
    delay: 40,
  });
  await expect(page).toHaveURL(/q=peche/);
  await expect(items.getByRole('listitem')).toHaveCount(1);
  await expect(
    items.getByRole('listitem', { name: 'Canne de pêche e2e' }),
  ).toBeVisible();
  // Une seule requête après la frappe, pas une par lettre.
  expect(requests).toHaveLength(1);

  await page.getByRole('button', { name: 'Effacer la recherche' }).click();
  await page.getByRole('button', { name: 'Filtres', exact: true }).click();
  await dialog('Filtres').getByRole('checkbox', { name: 'Stock bas' }).check();
  await dialog('Filtres')
    .getByRole('button', { name: 'Voir les résultats' })
    .click();
  await expect(page).toHaveURL('/produits?stockBas=1');
  await expect(page.getByRole('button', { name: 'Filtres (1)' })).toBeVisible();
  const moulinet = items.getByRole('listitem', {
    name: 'Moulinet Alcedo Sea 4000',
  });
  await expect(moulinet).toContainText('Rupture');
  await expect(
    items.getByRole('listitem', { name: 'Émerillon rapide Sele' }),
  ).toHaveCount(0);

  // La fiche se charge en une seule requête.
  const calls: string[] = [];
  const count = (request: { url: () => string; method: () => string }) => {
    if (
      request.url().includes('/api/admin/') &&
      request.method() !== 'OPTIONS'
    ) {
      calls.push(new URL(request.url()).pathname);
    }
  };
  page.on('request', count);
  await moulinet
    .getByRole('link', { name: 'Moulinet Alcedo Sea 4000' })
    .first()
    .click();
  await expect(heading('Moulinet Alcedo Sea 4000')).toBeVisible();
  await page.waitForLoadState('networkidle');
  page.off('request', count);
  expect(calls).toEqual([expect.stringMatching(/\/products\/[a-z0-9]+$/)]);
  await page.goBack();
  await expect(page).toHaveURL('/produits?stockBas=1');
  await expect(moulinet).toBeVisible();

  await page
    .getByRole('button', { name: 'Retirer le filtre Stock bas' })
    .click();
  await expect(page).toHaveURL('/produits');
  await page.getByLabel(/^Rechercher/).fill('introuvable');
  await expect(page.getByText('Aucun produit ne correspond.')).toBeVisible();
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(items.getByRole('listitem').first()).toBeVisible();
});

test.describe('rôles', () => {
  async function as(
    browser: import('@playwright/test').Browser,
    token: string,
  ) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([
      { name: 'admin_session', value: token, domain: 'localhost', path: '/' },
    ]);
    await stubCsrf(context);
    const target = await context.newPage();
    watch(target);
    await target.goto('/produits');
    await expect(target.getByRole('list', { name: 'Produits' })).toBeVisible();
    return { context, target };
  }

  async function openFiche(target: Page) {
    await target
      .getByRole('link', { name: 'Canne surfcasting Alcedo Ocean' })
      .first()
      .click();
    await expect(
      target.getByRole('heading', { name: 'Canne surfcasting Alcedo Ocean' }),
    ).toBeVisible();
    await target
      .getByRole('button', { name: 'Prix et stock', exact: true })
      .click();
  }

  test('CATALOG : ni prix d’achat ni marge', async ({ browser }) => {
    const { context, target } = await as(browser, E2E_SESSIONS.CATALOG);
    await openFiche(target);
    await target
      .getByRole('button', { name: /^Modifier la variante 4,20 m/ })
      .click();
    const panel = target.getByRole('dialog', {
      name: 'Modifier la variante',
    });
    await expect(panel.getByLabel('Prix de vente (DT)')).toHaveValue('189,900');
    await expect(panel.getByText(/Prix d’achat|Marge/)).toHaveCount(0);
    await context.close();
  });

  test('PREPARATION : lecture seule', async ({ browser }) => {
    const { context, target } = await as(browser, E2E_SESSIONS.PREPARATION);
    await expect(
      target.getByRole('button', { name: /Dupliquer|Archiver/ }),
    ).toHaveCount(0);
    await expect(
      target.getByRole('link', { name: 'Nouveau produit' }),
    ).toHaveCount(0);
    await expect(target.getByRole('link', { name: /^Modifier / })).toHaveCount(
      0,
    );
    await openFiche(target);
    await expect(target.getByText('Consultation seule.')).toBeVisible();
    await expect(target.getByLabel('Nom', { exact: true })).toBeDisabled();
    await expect(
      target.getByRole('button', {
        name: /Enregistrer|Publier|Archiver|Dupliquer|Supprimer|Ajouter|Modifier/,
      }),
    ).toHaveCount(0);
    await expect(target.getByText(/Prix d’achat|Marge/)).toHaveCount(0);
    await context.close();
  });
});
