// Les réglages de l'administrateur sur la boutique : numéro, adresse, horaires,
// textes, frais de livraison ; un champ vide est masqué ; une modification est
// visible sans redémarrage.
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import { E2E_API_URL } from '../../../packages/config/e2e-env';

const ADMIN = { email: 'e2e@example.com', password: 'Sirene2026' };
const ADMIN_ORIGIN = 'http://localhost:3002';
const PHONE = '+21622345678';

interface AdminSettings {
  updatedAt: string;
  [key: string]: unknown;
}

async function session(request: APIRequestContext) {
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

const main = (page: Page) => page.locator('main').innerText();

test.describe('réglages affichés sur la boutique', () => {
  test('le numéro des réglages partout : en-tête, pied de page, contact', async ({
    page,
  }) => {
    await page.goto('/contact');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Appeler' }),
    ).toHaveAttribute('href', `tel:${PHONE}`);
    await expect(
      page
        .getByRole('contentinfo')
        .getByRole('link', { name: '+216 22 345 678' }),
    ).toHaveAttribute('href', `tel:${PHONE}`);
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Appeler' }),
    ).toHaveAttribute('href', `tel:${PHONE}`);
    await expect(page.getByText('Téléphone : +216 22 345 678')).toBeVisible();
    const content = await main(page);
    expect(content).toContain('Rue du Port, Sfax');
    expect(content).toContain('Lun–Sam : 9 h – 18 h');
    expect(content).not.toContain('À COMPLÉTER');
  });

  test('livraison et paiement : délais, frais, gouvernorats, retours', async ({
    page,
  }) => {
    await page.goto('/livraison-paiement');
    const content = await main(page);
    expect(content).toContain('7,000');
    expect(content).toContain('gratuite à partir de');
    expect(content).toContain('150,000');
    expect(content).toContain('Retour sous 7 jours');
    await page.getByText('Quels sont les délais de livraison ?').click();
    await expect(
      page.getByText('Livraison en 2 à 4 jours ouvrés.'),
    ).toBeVisible();
    await page.getByText('Frais par gouvernorat').click();
    await expect(page.locator('dt', { hasText: 'Tunis' })).toBeVisible();
    expect(content).not.toContain('À COMPLÉTER');
  });

  test('à propos : le texte de l’administrateur', async ({ page }) => {
    await page.goto('/a-propos');
    await expect(
      page.getByText('Boutique de pêche créée par des passionnés.'),
    ).toBeVisible();
    expect(await main(page)).not.toContain('À COMPLÉTER');
  });

  test('les données structurées reprennent le téléphone et l’adresse', async ({
    page,
  }) => {
    await page.goto('/');
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const org = blocks
      .map((text) => JSON.parse(text))
      .find((data) => data['@type'] === 'Organization');
    expect(org.telephone).toBe(PHONE);
    expect(org.address.streetAddress).toBe('Rue du Port, Sfax');
  });

  test('une modification de l’administrateur est visible sans redémarrage, et un champ vidé disparaît', async ({
    page,
    request,
  }) => {
    const headers = await session(request);
    const read = async () =>
      (await (
        await request.get(`${E2E_API_URL}/api/admin/settings`, { headers })
      ).json()) as AdminSettings;
    const original = await read();
    const save = async (changes: Record<string, unknown>) => {
      const current = await read();
      const { updatedAt, ...rest } = current;
      const response = await request.put(`${E2E_API_URL}/api/admin/settings`, {
        headers,
        data: { ...rest, ...changes, updatedAt },
      });
      expect(response.status(), await response.text()).toBe(200);
    };
    try {
      await save({
        phone: '+21698765432',
        address: null,
        returnsPolicy: null,
      });
      // Le numéro change partout, l'adresse n'est plus affichée.
      await expect
        .poll(
          async () => {
            await page.goto('/contact');
            return page
              .getByRole('banner')
              .getByRole('link', { name: 'Appeler' })
              .getAttribute('href');
          },
          { timeout: 15_000 },
        )
        .toBe('tel:+21698765432');
      expect(await main(page)).not.toContain('Rue du Port');
      await page.goto('/livraison-paiement');
      await expect(
        page.getByRole('heading', { name: 'Retours et échanges' }),
      ).toHaveCount(0);

      // Sans numéro : plus aucun lien d'appel.
      await save({ phone: null });
      await expect
        .poll(
          async () => {
            await page.goto('/contact');
            return page.getByRole('link', { name: 'Appeler' }).count();
          },
          { timeout: 15_000 },
        )
        .toBe(0);
    } finally {
      await save(
        Object.fromEntries(
          Object.entries(original).filter(([key]) => key !== 'updatedAt'),
        ),
      );
    }
  });
});
