// Stock, sur un écran de téléphone. Joué après products.spec.ts : il part des
// produits de démonstration.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { SESSION_FILE } from './admin';

test.describe.configure({ mode: 'serial' });
// Vraie demande de caméra (factice) : la politique de permissions et la CSP
// de l'application sont ainsi vérifiées.
test.use({
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

let page: Page;
const violations: string[] = [];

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
  const context = await browser.newContext({
    storageState: SESSION_FILE,
    permissions: ['camera'],
  });
  await stubCsrf(context);
  // Edge et Chromium sous Windows et Linux n'ont pas de BarcodeDetector.
  await context.addInitScript(() => {
    Object.assign(window, {
      BarcodeDetector: class {
        async detect() {
          const code = (window as { fakeCode?: string }).fakeCode;
          return code ? [{ rawValue: code }] : [];
        }
      },
    });
  });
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
    .getByRole('link', { name: 'Stock' })
    .click();
  await expect(page).toHaveURL('/stock');
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.context().close();
});

const tab = (name: string) => page.getByRole('tab', { name, exact: true });
const bell = () => page.getByRole('button', { name: /^Notifications/ });
const lines = () => page.getByRole('list', { name: 'Lignes de la réception' });

const unread = async () =>
  Number(
    /(\d+) non lue/.exec((await bell().getAttribute('aria-label'))!)?.[1] ?? 0,
  );

const SPOOL = 'Turlutte Sele Eging Pro · Rose · 2,5';
const SINGLE = 'Sac Akami Tackle Bag · Bleu · Moyen';

async function add(search: string, name: string) {
  await page.getByLabel(/^Ajouter un produit/).fill(search);
  await page.getByRole('button', { name: `Ajouter ${name}` }).click();
}

test('réception de deux produits trouvés par la recherche', async () => {
  await expect(
    page.getByText(/^Valeur du stock : .+ DT \(achat\)/),
  ).toBeVisible();
  await tab('Réception').click();
  await add('sac akami', SINGLE);
  await add('turlutte sele', SPOOL);

  const single = lines().getByRole('listitem', { name: SINGLE });
  await expect(single).toContainText('Stock : 15 → 16');
  await single
    .getByRole('button', { name: `Ajouter une unité de ${SINGLE}` })
    .click();
  await expect(single).toContainText('Stock : 15 → 17');
  const plus = await single
    .getByRole('button', { name: `Ajouter une unité de ${SINGLE}` })
    .boundingBox();
  expect(Math.round(plus!.width)).toBeGreaterThanOrEqual(44);
  expect(Math.round(plus!.height)).toBeGreaterThanOrEqual(44);
  await lines()
    .getByRole('listitem', { name: SPOOL })
    .getByLabel(`Quantité de ${SPOOL}`)
    .fill('10');
  await page.getByLabel('Référence (bon de livraison)').fill('BL-E2E');

  await page
    .getByRole('button', { name: 'Valider la réception (12 articles)' })
    .click();
  const recap = page.getByRole('dialog', { name: 'Confirmer la réception' });
  await expect(recap).toContainText('+10');

  // Réseau coupé : le même envoi peut être refait sans risque.
  const keys: string[] = [];
  await page.route('**/api/admin/stock/receptions', async (route) => {
    keys.push((await route.request().allHeaders())['idempotency-key']);
    if (keys.length === 1) {
      // Le serveur traite, mais la réponse se perd.
      await route.fetch();
      await route.abort('connectionreset');
    } else {
      await route.continue();
    }
  });
  await recap.getByRole('button', { name: /^Confirmer/ }).click();
  await expect(page.getByText(/Connexion coupée/)).toBeVisible();
  await page
    .getByRole('button', { name: 'Valider la réception (12 articles)' })
    .click();
  await recap.getByRole('button', { name: /^Confirmer/ }).click();
  await expect(
    page.getByText('Réception enregistrée : 12 articles.'),
  ).toBeVisible();
  await page.unroute('**/api/admin/stock/receptions');
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);

  // Une seule réception, malgré les deux envois.
  await tab('État du stock').click();
  await page.getByLabel(/^Rechercher/).fill('sac akami');
  await expect(
    page.getByRole('list', { name: 'Stock' }).getByRole('listitem', {
      name: SINGLE,
    }),
  ).toContainText('17');
});

test('scanner : le même code augmente la quantité', async () => {
  await tab('Réception').click();
  await page.getByRole('button', { name: 'Scanner' }).click();
  const sheet = page.getByRole('dialog', { name: 'Scanner un code-barres' });
  // La caméra démarre : permission et CSP le permettent.
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector('video')?.readyState ?? 0),
    )
    .toBeGreaterThan(1);

  const sku = await page.evaluate(async () => {
    const response = await fetch(
      // Chemin relayé par l'admin (même origine), jamais l'API en direct.
      '/api/admin/stock/variants?search=sac%20akami',
      { credentials: 'include' },
    );
    return ((await response.json()) as { items: { sku: string }[] }).items[0]
      .sku;
  });
  const show = (code: string | null) =>
    page.evaluate((value) => {
      (window as { fakeCode?: string | null }).fakeCode = value;
    }, code);

  await show(sku);
  await expect(sheet).toContainText(`Ajouté : ${SINGLE}`);
  await show(null);
  await page.waitForTimeout(2200);
  await show(sku);
  const quantity = page.getByLabel(`Quantité de ${SINGLE}`);
  await expect(quantity).toHaveValue('2');
  await show(null);
  await sheet.getByRole('button', { name: 'Terminer' }).click();
  await expect(quantity).toHaveValue('2');
  await page
    .getByRole('button', { name: `Retirer ${SINGLE} de la réception` })
    .click();
});

test('correction par comptage sous le seuil, puis la cloche', async () => {
  const before = await unread();
  await tab('État du stock').click();
  const sheet = page.getByRole('dialog', { name: 'Corriger le stock' });
  // Une première alerte, sur la tresse.
  await page.getByLabel(/^Rechercher/).fill('turlutte sele');
  await page.getByRole('button', { name: `Corriger ${SPOOL}` }).click();
  await sheet.getByLabel('Stock réel').fill('1');
  await sheet
    .getByRole('button', { name: 'Enregistrer la correction' })
    .click();
  await sheet.getByRole('button', { name: 'Confirmer la correction' }).click();
  await expect.poll(unread).toBe(before + 1);

  await page.getByLabel(/^Rechercher/).fill('sac akami');
  await page.getByRole('button', { name: `Corriger ${SINGLE}` }).click();
  await sheet.getByLabel('Stock réel').fill('2');
  await expect(sheet).toContainText('17 → 2 (−15)');

  // Plus de 10 unités d'écart : confirmation demandée.
  await sheet
    .getByRole('button', { name: 'Enregistrer la correction' })
    .click();
  await expect(sheet).toContainText('Écart important');
  await sheet.getByRole('button', { name: 'Confirmer la correction' }).click();
  await expect(page.getByText('Stock corrigé : 17 → 2.')).toBeVisible();

  // La cloche suit sans attendre les 60 secondes.
  await expect.poll(unread).toBe(before + 2);
});

test('historique de la réception et de la correction', async () => {
  await tab('Historique').click();
  const list = page.getByRole('list', { name: 'Mouvements' });
  const first = list.getByRole('listitem').first();
  await expect(first).toContainText('−15');
  await expect(first).toContainText('Stock : 17 → 2');
  await expect(first).toContainText('Correction · Inventaire');

  await page.getByLabel('Raison', { exact: true }).selectOption('RESTOCK');
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list).toContainText('Réf. BL-E2E');

  await page.getByLabel('Produit', { exact: true }).fill('sac akami');
  await page.getByRole('button', { name: `Filtrer sur ${SINGLE}` }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText('+2');
});

test('cloche : un panneau des dernières notifications, sans rien marquer comme lu', async () => {
  const before = await unread();
  expect(before).toBeGreaterThanOrEqual(2);
  await bell().click();
  await expect(bell()).toHaveAttribute('aria-expanded', 'true');
  const panel = page.getByRole('dialog', { name: 'Notifications' });
  await expect(panel).toBeVisible();
  const items = panel
    .getByRole('list', { name: 'Dernières notifications' })
    .getByRole('listitem');
  // Cinq au plus, les non lues en tête et mises en valeur.
  expect(await items.count()).toBeLessThanOrEqual(5);
  await expect(items.first()).toContainText(`Stock bas : ${SINGLE}`);
  await expect(items.first()).toContainText('Nouvelle');
  await expect(items.first()).toContainText('à l’instant');
  // Chaque notification propose « Ajuster le stock » puis la fiche.
  await expect(
    items.first().getByRole('link', { name: 'Ajuster le stock' }),
  ).toBeVisible();
  await expect(
    items.first().getByRole('link', { name: 'Voir la fiche produit' }),
  ).toBeVisible();
  // Ouvrir le panneau n'a rien marqué comme lu.
  await expect.poll(unread).toBe(before);
  // Pas de défilement horizontal du panneau, boutons de 44 px.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const link = (await items
    .first()
    .getByRole('link', { name: 'Ajuster le stock' })
    .boundingBox())!;
  expect(Math.round(link.height)).toBeGreaterThanOrEqual(44);

  // Échap ferme et rend le focus à la cloche.
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(bell()).toHaveAttribute('aria-expanded', 'false');
  await expect(bell()).toBeFocused();
  // Un toucher sur le fond ferme aussi.
  await bell().click();
  await expect(panel).toBeVisible();
  await page.mouse.click(195, 40);
  await expect(panel).toBeHidden();
  await expect.poll(unread).toBe(before);
});

test('alerte de stock : « Ajuster le stock » ouvre la correction de la variante', async () => {
  const before = await unread();
  await bell().click();
  const panel = page.getByRole('dialog', { name: 'Notifications' });
  const item = panel
    .getByRole('listitem')
    .filter({ hasText: `Stock bas : ${SINGLE}` });
  await item.getByRole('link', { name: 'Ajuster le stock' }).click();
  await expect(page).toHaveURL(/\/stock\?variante=/);
  const sheet = page.getByRole('dialog', { name: 'Corriger le stock' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(SINGLE);
  await expect(sheet).toContainText('Stock actuel : 2');
  await expect(sheet.getByLabel('Stock réel')).toBeVisible();
  // Le clic a marqué la notification comme lue ; la ligne est mise en évidence.
  await expect.poll(unread).toBe(before - 1);
  await sheet.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('listitem', { name: SINGLE })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('notifications : tout marquer comme lu, puis la fiche produit', async () => {
  await bell().click();
  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('link', { name: 'Voir toutes les notifications' })
    .click();
  await expect(page).toHaveURL('/notifications');
  const before = await unread();
  const items = page
    .getByRole('list', { name: 'Notifications' })
    .getByRole('listitem');
  const unreadOnes = items.filter({ hasText: 'Nouvelle' });
  if (before > 0) {
    await unreadOnes
      .first()
      .getByRole('button', { name: 'Marquer comme lu' })
      .click();
    await expect.poll(unread).toBe(before - 1);
  }
  await page.getByRole('button', { name: 'Tout marquer comme lu' }).click();
  await expect.poll(unread).toBe(0);

  const item = items.filter({ hasText: `Stock bas : ${SINGLE}` });
  // Les alertes du catalogue de démonstration remplissent plusieurs pages.
  await expect(async () => {
    if (!(await item.count())) {
      await page.getByRole('button', { name: 'Afficher plus' }).click();
    }
    expect(await item.count()).toBeGreaterThan(0);
  }).toPass();
  await item.getByRole('link', { name: 'Voir la fiche produit' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sac Akami Tackle Bag' }),
  ).toBeVisible();
});

test('depuis la fiche : corriger et voir l’historique', async () => {
  await page
    .getByRole('button', { name: 'Prix et stock', exact: true })
    .click();
  await page.getByRole('button', { name: /^Corriger le stock de/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Corriger le stock' });
  await sheet.getByLabel('Stock réel').fill('1');
  await sheet.getByLabel('Motif', { exact: true }).selectOption('BREAKAGE');
  await expect(sheet).toContainText('2 → 1 (−1)');
  await sheet
    .getByRole('button', { name: 'Enregistrer la correction' })
    .click();
  await expect(page.getByText('Stock corrigé : 2 → 1.')).toBeVisible();
  await expect(page.getByText('Stock actuel : 1')).toBeVisible();

  await page.getByRole('link', { name: /^Historique de/ }).click();
  await expect(tab('Historique')).toHaveAttribute('aria-selected', 'true');
  await expect(
    page
      .getByRole('list', { name: 'Mouvements' })
      .getByRole('listitem')
      .first(),
  ).toContainText('Correction · Casse');
});

test('l’onglet caché n’interroge pas l’API', async () => {
  let calls = 0;
  const count = (request: { url: () => string }) => {
    if (request.url().includes('unread-count')) {
      calls += 1;
    }
  };
  await page.clock.install();
  await page.reload();
  await expect(bell()).toBeVisible();
  await page.waitForLoadState('networkidle');
  page.on('request', count);

  await page.clock.runFor(61_000);
  await expect.poll(() => calls).toBe(1);
  await page.evaluate(() =>
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    }),
  );
  await page.clock.runFor(180_000);
  expect(calls).toBe(1);
  page.off('request', count);
});
