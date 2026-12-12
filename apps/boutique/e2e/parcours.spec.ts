// Vérification finale du sprint 3 : le parcours complet sur téléphone, puis une
// modification de prix faite dans l'administration (par l'API, comme le fait
// l'admin), visible sans redémarrage sur la fiche, la liste et la recherche.
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import { E2E_API_URL } from '../../../packages/config/e2e-env';

const ADMIN = { email: 'e2e@example.com', password: 'Sirene2026' };
const ADMIN_ORIGIN = 'http://localhost:3002';

test.describe('parcours complet sur téléphone', () => {
  test('accueil → Egging → filtre taille → fiche turlutte → variante → téléphone', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByRole('region', { name: 'Nos univers' })
      .getByRole('link', { name: /^Pêche/ })
      .click();
    await expect(page).toHaveURL('/univers/peche');
    await page
      .getByRole('region', { name: 'Techniques' })
      .getByRole('link', { name: 'Egging (calamar)' })
      .click();
    await expect(page).toHaveURL('/categorie/egging-calamar');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Egging (calamar)' }),
    ).toBeVisible();

    // Les turluttes d'abord (la taille se lit alors en nombres)…
    await page.getByRole('button', { name: /^Filtres/ }).click();
    const panel = page.getByRole('dialog', { name: 'Filtres' });
    await panel.locator('summary', { hasText: 'Sous-famille' }).click();
    await panel.getByRole('checkbox', { name: /^Turluttes/ }).check();
    await panel.getByRole('button', { name: /^Voir/ }).click();
    await expect(page).toHaveURL(/subfamily=turluttes/);

    // … puis le filtre « Taille » : de 2,5 à 3.
    await page.getByRole('button', { name: /^Filtres/ }).click();
    const taille = panel
      .locator('details')
      .filter({ has: page.locator('summary', { hasText: 'Taille' }) });
    await taille.locator('summary').click();
    await taille.getByLabel('Minimum').fill('2,5');
    await taille.getByLabel('Maximum').fill('3');
    await taille.getByLabel('Maximum').press('Tab');
    await panel.getByRole('button', { name: /^Voir/ }).click();
    await expect(page).toHaveURL(/f\.taille=2\.5-3/);

    // La turlutte Sele fait partie des résultats : on ouvre sa fiche.
    await page
      .getByRole('link', { name: /Turlutte Sele Eging Pro/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/produit\/turlutte-sele-eging/);

    // Une variante : taille 3, puis couleur Orange.
    await page
      .getByRole('radiogroup', { name: 'Taille' })
      .getByRole('radio', { name: /^3,0/ })
      .click();
    await page
      .getByRole('radiogroup', { name: 'Couleur' })
      .getByRole('radio', { name: /Orange/ })
      .click();
    await expect(page).toHaveURL(/\?v=/);
    const ref = (await page.getByText(/^Réf\. /).innerText()).replace(
      'Réf. ',
      '',
    );

    // « Commander par téléphone » : un appel, avec la référence à indiquer.
    await expect(
      page.getByRole('link', { name: /^Commander par téléphone/ }),
    ).toHaveAttribute('href', /^tel:\+216/);
    await expect(page.getByText(`Indiquez la référence ${ref}`)).toBeVisible();
  });
});

/** Ouvre une session d'administration par l'API (cookie dans le contexte). */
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

interface AdminProduct {
  id: string;
  /** Version de la fiche : exigée à chaque modification (verrou optimiste). */
  updatedAt: string;
  variants: { id: string; updatedAt: string; price: string }[];
}

const PRODUCT = 'moulinet-akami-surf-7000';

test.describe('une modification de prix dans l’admin', () => {
  const text = async (page: Page, url: string) => {
    await page.goto(url);
    return page.locator('main').innerText();
  };

  test('est visible sur la fiche, la liste et la recherche, sans redémarrage', async ({
    page,
    request,
  }) => {
    const headers = await adminSession(request);
    const found = await request.get(
      `${E2E_API_URL}/api/admin/products?search=${PRODUCT}`,
      { headers },
    );
    const { items } = (await found.json()) as { items: { id: string }[] };
    const detailUrl = `${E2E_API_URL}/api/admin/products/${items[0].id}`;
    const read = async () =>
      (await (
        await request.get(detailUrl, { headers })
      ).json()) as AdminProduct;
    const product = await read();
    const variant = product.variants[0];
    const original = variant.price;

    const setPrice = async (price: string) => {
      const current = await read();
      const response = await request.patch(
        `${detailUrl}/variants/${variant.id}`,
        { headers, data: { price, updatedAt: current.updatedAt } },
      );
      expect(response.status(), await response.text()).toBe(200);
    };

    try {
      // Avant : la fiche, la liste et la recherche affichent l'ancien prix.
      const before = await text(page, `/produit/${PRODUCT}`);
      expect(before).not.toContain('777,000');

      await setPrice('777.000');

      // L'API prévient la boutique : la fiche, la liste et la recherche
      // montrent le nouveau prix sans redémarrage ni attente de 5 minutes.
      for (const url of [
        `/produit/${PRODUCT}`,
        '/categorie/moulinets',
        '/recherche?q=moulinet',
      ]) {
        await expect
          .poll(async () => text(page, url), {
            message: `le nouveau prix doit apparaître sur ${url}`,
            timeout: 15_000,
          })
          .toContain('777,000');
      }
    } finally {
      await setPrice(original);
    }

    // Remis à l'état d'origine.
    await expect
      .poll(async () => text(page, `/produit/${PRODUCT}`), { timeout: 15_000 })
      .not.toContain('777,000');
  });
});
