// Réglages de la boutique (ADMIN), sur un écran de téléphone.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { E2E_SESSIONS, SESSION_FILE } from './admin';

test.describe.configure({ mode: 'serial' });

let page: Page;

/** Voir products.spec.ts : /csrf est limité à 5 appels par minute. */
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

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: SESSION_FILE });
  await stubCsrf(context);
  page = await context.newPage();
  await page.goto('/tableau-de-bord');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name: 'Réglages' })
    .click();
  await expect(page).toHaveURL('/reglages');
});

test.afterAll(async () => {
  await page.context().close();
});

test('la page Réglages affiche ses sections', async () => {
  await expect(
    page.getByRole('heading', { level: 1, name: 'Réglages' }),
  ).toBeVisible();
  for (const title of [
    'La boutique',
    'Textes de la boutique',
    'Bannière de l’accueil',
    'Réseaux sociaux',
    'Pages légales',
    'Textes des pages légales',
    'Frais de livraison',
    'E-mails envoyés aux clients',
    'Alertes pour l’équipe',
  ]) {
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
  }
});

test('un numéro invalide est signalé sous le champ', async () => {
  await page.getByLabel('Téléphone').fill('+33 6 12 34 56 78');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Numéro tunisien invalide')).toBeVisible();
});

test('enregistre, puis relit les valeurs normalisées', async () => {
  await page.getByLabel('Téléphone').fill('22 345 678');
  await page.getByLabel('Adresse').fill('Rue du Port, Sfax');
  await page.getByLabel('Frais par défaut (DT)').fill('7,500');
  await page.getByLabel('Livraison gratuite à partir de (DT)').fill('150');
  await page.getByText('Prix par gouvernorat (facultatif)').click();
  await page.getByLabel('Tunis', { exact: true }).fill('5');
  await page.getByLabel('E-mail pour les alertes').fill('Equipe@Example.com');
  await page.getByRole('switch', { name: 'Commande annulée' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
  // Valeurs normalisées par l'API.
  await expect(page.getByLabel('Téléphone')).toHaveValue('+21622345678');
  await expect(page.getByLabel('Frais par défaut (DT)')).toHaveValue('7,500');
  await expect(page.getByLabel('E-mail pour les alertes')).toHaveValue(
    'equipe@example.com',
  );

  await page.reload();
  await expect(page.getByLabel('Téléphone')).toHaveValue('+21622345678');
  await expect(page.getByLabel('Adresse')).toHaveValue('Rue du Port, Sfax');
  await expect(
    page.getByRole('switch', { name: 'Commande annulée' }),
  ).toHaveAttribute('aria-checked', 'false');
});

test('les informations légales s’enregistrent et se relisent', async () => {
  await page.getByLabel('Raison sociale').fill('Sirène SARL');
  await page.getByLabel('Délai de retour').fill('7 jours');
  await page.getByLabel('Conditions générales de vente').fill('## Mes CGV');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Raison sociale')).toHaveValue('Sirène SARL');
  await expect(page.getByLabel('Délai de retour')).toHaveValue('7 jours');
  await expect(page.getByLabel('Conditions générales de vente')).toHaveValue(
    '## Mes CGV',
  );
});

test('la bannière et les réseaux sociaux s’enregistrent et se relisent', async () => {
  await page.getByLabel('Titre', { exact: true }).fill('Soldes d’été');
  await page.getByLabel('Texte du bouton (30 caractères au maximum)').fill('Voir les promos');
  // Le raccourci remplit le lien.
  await page.getByLabel('Raccourci pour le lien').selectOption('/promos');
  await expect(page.getByLabel('Lien du bouton')).toHaveValue('/promos');
  await page.getByLabel('Facebook').fill('https://www.facebook.com/lasirene');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Titre', { exact: true })).toHaveValue('Soldes d’été');
  await expect(page.getByLabel('Lien du bouton')).toHaveValue('/promos');
  await expect(page.getByLabel('Facebook')).toHaveValue('https://www.facebook.com/lasirene');
});

test('un lien externe ou http est refusé sous le champ', async () => {
  await page.getByLabel('Lien du bouton').fill('https://example.com');
  await page.getByLabel('Instagram').fill('http://instagram.com/lasirene');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toHaveCount(0);
  await expect(page.getByLabel('Lien du bouton')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Instagram')).toHaveAttribute('aria-invalid', 'true');
  await page.reload();
});

test('une modification faite ailleurs est refusée', async () => {
  // Une seconde fenêtre enregistre d'abord.
  const other = await page.context().newPage();
  await other.goto('/reglages');
  await other.getByLabel('Adresse').fill('Autre adresse');
  await other.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(other.getByText('Réglages enregistrés.')).toBeVisible();
  await other.close();

  await page.getByLabel('Adresse').fill('Adresse périmée');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: /modifiés/ }),
  ).toBeVisible();
});

// Photo panoramique (3 pour 1), fabriquée dans le navigateur.
async function makeWidePhoto(color: string) {
  const data = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 533;
    const context = canvas.getContext('2d')!;
    context.fillStyle = fill;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }, color);
  return {
    name: 'banniere.jpg',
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

test('ajouter, remplacer puis supprimer une photo de la bannière', async () => {
  const section = page.getByRole('region', { name: 'Photos de la bannière' });
  const image = section.getByRole('img', {
    name: 'Photo 1 actuelle de la bannière',
  });
  const input = section.locator('fieldset').first().locator('input[type="file"]');

  await input.setInputFiles(await makeWidePhoto('#144e76'));
  await loaded(image);
  const first = await image.getAttribute('src');
  expect(first).toMatch(/\/media\/hero\/.+-800\.webp$/);

  await input.setInputFiles(await makeWidePhoto('#0d7b95'));
  await expect(image).not.toHaveAttribute('src', first!);
  await loaded(image);

  await section
    .getByRole('button', { name: 'Supprimer la photo' })
    .first()
    .click();
  await section
    .getByRole('button', { name: 'Confirmer la suppression' })
    .click();
  await expect(image).toHaveCount(0);
  await expect(section.getByText('Aucune photo.').first()).toBeVisible();
});

test('un employé ne voit pas les Réglages et ne peut pas les ouvrir', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addCookies([
    {
      name: 'admin_session',
      value: E2E_SESSIONS.EMPLOYE,
      domain: 'localhost',
      path: '/',
    },
  ]);
  const other = await context.newPage();
  await other.goto('/tableau-de-bord');
  await other.getByRole('button', { name: 'Menu' }).click();
  const menu = other.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('link', { name: 'Produits' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Réglages' })).toHaveCount(0);
  // Par l'adresse : l'API refuse, la page l'explique.
  await other.goto('/reglages');
  await expect(
    other.getByText('Cette page est réservée aux administrateurs.'),
  ).toBeVisible();
  await expect(other.getByLabel('Téléphone')).toHaveCount(0);
  await context.close();
});
