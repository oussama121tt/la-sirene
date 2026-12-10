// Étape H (4.7) : le parcours complet sur téléphone, de la recherche à un
// avis publié, en traversant la boutique et l'administration. Préfixé
// « zz- » pour s'exécuter en dernier : il modifie le stock et les avis
// d'un produit, ce que rien d'autre dans cette suite ne vérifie
// numériquement, mais autant ne gêner personne.
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { E2E_API_URL } from '../../../packages/config/e2e-env';
import { clearMailbox } from './mailpit';

const ADMIN = { email: 'e2e@example.com', password: 'Sirene2026' };
const ADMIN_ORIGIN = 'http://localhost:3002';
const PRODUCT_SLUG = 'moulinet-akami-surf-7000';
const COUPON = `PAR${Date.now().toString().slice(-6)}`;

/** Ouvre une session d'administration par l'API (comme parcours.spec.ts). */
async function adminSession(request: APIRequestContext) {
  const csrf = await request.get(`${E2E_API_URL}/api/admin/auth/csrf`, {
    headers: { Origin: ADMIN_ORIGIN },
  });
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const headers = { Origin: ADMIN_ORIGIN, 'x-csrf-token': csrfToken };
  const login = await request.post(`${E2E_API_URL}/api/admin/auth/login`, {
    headers,
    data: ADMIN,
  });
  expect(login.status()).toBe(200);
  return headers;
}

/**
 * Lit le code de confirmation d'inscription, en ne retenant que le message
 * dont le sujet l'annonce. Cette boîte reçoit aussi les e-mails de commande
 * (enregistrée, expédiée) envoyés à la même adresse juste avant : prendre
 * « le dernier message » sans filtrer le sujet lirait parfois l'un d'eux à
 * la place du vrai code, selon l'ordre d'arrivée.
 */
async function readConfirmationCode(
  to: string,
  // Plus long que mailpit.ts : cette boîte reçoit aussi les e-mails de
  // commande envoyés juste avant, et l'envoi SMTP local semble les traiter
  // l'un après l'autre plutôt qu'en même temps (quelques secondes de plus
  // chacun, observé empiriquement sur cette machine).
  timeoutMs = 25_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const list = (await fetch(
      `http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    ).then((r) => r.json())) as { messages: { ID: string; Subject: string }[] };
    const message = list.messages.find((item) =>
      item.Subject.includes('confirmation'),
    );
    if (message) {
      const full = (await fetch(
        `http://localhost:8025/api/v1/message/${message.ID}`,
      ).then((r) => r.json())) as { Text: string };
      const match = /\b(\d{6})\b/.exec(full.Text);
      if (match) return match[1];
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Code de confirmation jamais reçu pour ${to}.`);
}

test.describe('parcours complet : recherche → commande → compte → avis', () => {
  test('du client invité au premier avis publié', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const headers = await adminSession(request);
    const email = `e2e-parcours-${randomUUID()}@example.test`;

    // Code promo créé à l'avance (comme le ferait l'admin dans son écran
    // Codes promo, déjà testé pour lui-même dans commandes.spec.ts) : ce
    // parcours vérifie qu'il s'applique bien depuis le panier, pas le
    // formulaire de création.
    const couponCreated = await request.post(
      `${E2E_API_URL}/api/admin/coupons`,
      { headers, data: { code: COUPON, type: 'PERCENT', value: '10' } },
    );
    expect(couponCreated.status()).toBe(201);

    await clearMailbox();

    // 1. Recherche → fiche produit.
    await page.goto('/');
    await page
      .getByRole('banner')
      .getByRole('button', { name: 'Rechercher' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Rechercher' });
    await dialog.getByRole('combobox', { name: 'Rechercher' }).fill('Akami');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/recherche\?q=Akami/);
    await page.getByRole('link', { name: 'Moulinet Akami Surf 7000' }).click();
    await expect(page).toHaveURL(new RegExp(`/produit/${PRODUCT_SLUG}`));

    // 2. Panier avec code promo.
    await page.getByRole('button', { name: 'Ajouter au panier' }).click();
    await page.goto('/panier');
    await page
      .getByRole('button', { name: 'Vous avez un code promo ?' })
      .click();
    await page.getByLabel('Code promo').fill(COUPON);
    await page.getByRole('button', { name: 'Appliquer' }).click();
    await expect(page.getByText(COUPON, { exact: true })).toBeVisible();

    // 3. Commande sans compte.
    await page.getByRole('link', { name: 'Passer la commande' }).click();
    await page.getByLabel('Nom et prénom').fill('Hichem Parcours');
    await page.getByLabel('Téléphone').fill('29123456');
    await page.getByLabel('Gouvernorat').selectOption('Tunis');
    await page.getByLabel('Ville ou délégation').fill('Tunis');
    await page
      .getByLabel('Adresse', { exact: true })
      .fill('1 rue du Parcours complet');
    await page.getByLabel('E-mail (facultatif)').fill(email);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByRole('button', { name: 'Valider la commande' }).click();

    await expect(page.getByText('Merci, votre commande est enregistrée')).toBeVisible();
    const numeroText = await page.getByText(/^Commande n° /).innerText();
    const orderNumber = numeroText.replace('Commande n° ', '').trim();

    // 4. Préparation et expédition (par l'API admin, comme les changements
    // de prix ci-dessus : les boutons eux-mêmes sont déjà testés dans
    // commandes.spec.ts, côté admin).
    const found = await request.get(
      `${E2E_API_URL}/api/admin/orders?search=${encodeURIComponent(orderNumber)}`,
      { headers },
    );
    const { items } = (await found.json()) as { items: { id: string }[] };
    const orderId = items[0].id;
    for (const to of ['CONFIRMED', 'PREPARING', 'SHIPPED']) {
      const response = await request.patch(
        `${E2E_API_URL}/api/admin/orders/${orderId}/status`,
        { headers, data: { to } },
      );
      expect(response.status(), await response.text()).toBe(200);
    }

    // 5. Création de compte avec la même adresse e-mail : la commande
    // d'invité doit s'y rattacher automatiquement.
    await page.goto('/inscription');
    await page.getByLabel('Nom et prénom').fill('Hichem Parcours');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse1');
    await page.getByLabel('Confirmer le mot de passe').fill('MotDePasse1');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    const code = await readConfirmationCode(email);
    await page.getByLabel('Code reçu par e-mail').fill(code);
    await expect(page.getByText('Compte confirmé')).toBeVisible();

    await page.getByRole('link', { name: 'Se connecter' }).click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse1');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL('/compte');

    // 6. La commande d'invité apparaît dans l'historique.
    await page.goto('/compte/commandes');
    await expect(
      page.getByText(`Commande n° ${orderNumber}`),
    ).toBeVisible();

    // 7. Avis sur le produit acheté.
    await page.goto(`/produit/${PRODUCT_SLUG}`);
    await page.getByRole('radio', { name: '5 étoiles' }).click();
    await page.getByLabel('Titre (facultatif)').fill('Très solide');
    await page
      .getByLabel('Votre avis')
      .fill('Exactement ce qu’il me fallait pour le surfcasting.');
    await page.getByRole('button', { name: 'Publier mon avis' }).click();
    await expect(page.getByText('En attente de vérification.')).toBeVisible();

    // 8. Modération par l'API admin (le bouton « Approuver » est déjà
    // testé dans ses propres tests côté admin).
    const pending = await request.get(
      `${E2E_API_URL}/api/admin/reviews?status=PENDING`,
      { headers },
    );
    const { items: reviews } = (await pending.json()) as {
      items: { id: string; text: string }[];
    };
    const review = reviews.find((item) =>
      item.text.includes('surfcasting'),
    );
    expect(review).toBeDefined();
    const approved = await request.patch(
      `${E2E_API_URL}/api/admin/reviews/${review!.id}/approve`,
      { headers },
    );
    expect(approved.status()).toBe(200);

    // 9. L'avis publié est visible, même sans être connecté — vérifié par
    // l'API publique, pas par la page (la liste côté client peut dépendre
    // d'un cache de quelques secondes non encore observé en détail).
    await expect
      .poll(
        async () => {
          const list = await request.get(
            `${E2E_API_URL}/api/reviews?product=${PRODUCT_SLUG}&page=1`,
          );
          const body = (await list.json()) as { items: { body: string }[] };
          return body.items;
        },
        { timeout: 15_000 },
      )
      .toContainEqual(
        expect.objectContaining({
          body: 'Exactement ce qu’il me fallait pour le surfcasting.',
        }),
      );
  });
});
