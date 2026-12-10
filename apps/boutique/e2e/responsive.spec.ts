// Aucun défilement horizontal, sur aucune page, à aucune largeur.
import { expect, test, type Page } from '@playwright/test';
import { NO_OVERFLOW, overflow } from '../../../packages/config/e2e-overflow';
import {
  BOUTIQUE_ROUTES,
  CHECKED_WIDTHS,
} from '../../../packages/config/e2e-routes';
import { SESSION_FILE } from './customer';

const check = async (page: Page, width: number, label: string) =>
  expect(await page.evaluate(overflow, width), label).toEqual(NO_OVERFLOW);

const open = async (page: Page, path: string, heading: string) => {
  await page.goto(path);
  await expect(
    page.getByRole('heading', { level: 1, name: heading, exact: true }),
  ).toBeVisible();
};

for (const width of CHECKED_WIDTHS) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('toutes les pages', async ({ page }) => {
      for (const route of BOUTIQUE_ROUTES.filter((r) => !r.auth)) {
        await page.goto(route.url ?? route.path);
        await expect(
          page.getByRole('heading', {
            level: 1,
            name: route.heading,
            exact: true,
          }),
        ).toBeVisible();
        await check(page, width, route.path);
      }
    });

    test.describe('connecté', () => {
      test.use({ storageState: SESSION_FILE });

      test('pages du compte', async ({ page }) => {
        for (const route of BOUTIQUE_ROUTES.filter((r) => r.auth)) {
          await open(page, route.url ?? route.path, route.heading);
          await check(page, width, route.path);
        }
      });
    });

    test('listes avec filtres actifs et panneau ouvert', async ({ page }) => {
      for (const path of [
        '/categorie/leurres?subfamily=turluttes&brand=sele&f.taille=2.5-3',
        '/categorie/nom-tres-long',
        '/marque/akami?inStock=true',
        '/promos?sort=price_asc',
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await check(page, width, path);
      }
      await page.goto('/categorie/leurres');
      if (width < 1024) {
        await page.getByRole('button', { name: /^Filtres/ }).click();
        const panel = page.getByRole('dialog', { name: 'Filtres' });
        await expect(panel).toBeVisible();
        for (const group of ['Sous-famille', 'Marque', 'Prix', 'Taille']) {
          await panel.locator('summary', { hasText: group }).click();
        }
        await check(page, width, 'panneau de filtres');
      } else {
        const aside = page.getByRole('complementary', { name: 'Filtres' });
        for (const group of ['Sous-famille', 'Marque', 'Prix', 'Taille']) {
          await aside.locator('summary', { hasText: group }).click();
        }
        await check(page, width, 'colonne de filtres');
      }
    });

    test('deux fiches produit, dont la barre fixe', async ({ page }) => {
      for (const slug of [
        'turlutte-sele-eging?v=ZZZ',
        'canne-surfcasting-alcedo',
      ]) {
        await page.goto(`/produit/${slug}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await check(page, width, slug);
        await page.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        await check(page, width, `${slug} (bas de page)`);
      }
    });

    test('recherche : suggestions ouvertes, résultats, aucun résultat', async ({
      page,
    }) => {
      await page.goto('/');
      const input =
        width < 1024
          ? page
              .getByRole('dialog', { name: 'Rechercher' })
              .getByRole('combobox')
          : page.getByRole('banner').getByRole('combobox');
      if (width < 1024) {
        await page
          .getByRole('banner')
          .getByRole('button', { name: 'Rechercher' })
          .click();
        await check(page, width, 'surface de recherche');
      }
      await input.fill('canne');
      await expect(page.getByRole('option').first()).toBeVisible();
      await check(page, width, 'suggestions');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/recherche?q=canne');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await check(page, width, '/recherche?q=canne');
      await page.goto('/recherche?q=zzqqxx');
      await expect(
        page.getByRole('heading', { name: 'Aucun résultat pour « zzqqxx »' }),
      ).toBeVisible();
      await check(page, width, 'aucun résultat');
    });

    test('menu et chat', async ({ page }) => {
      await page.goto('/');
      for (const [button, dialog] of [
        ['Menu', 'Menu'],
        ['Ouvrir le chat', 'Notre conseiller arrive bientôt'],
      ]) {
        await page.getByRole('button', { name: button }).click();
        await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
        await check(page, width, button);
        await page.keyboard.press('Escape');
      }
    });
  });
}

test('respecte les zones sûres (encoche, barre du bas)', async ({ page }) => {
  // Insets d'un téléphone tenu en paysage, simulés par le navigateur.
  const insets = { top: 20, left: 47, right: 47, bottom: 34 };
  const session = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await session.send(
    'Emulation.setSafeAreaInsetsOverride' as never,
    {
      insets,
    } as never,
  );
  await page.goto('/');

  const box = async (name: string, role: 'button' | 'link') =>
    (await page.getByRole(role, { name }).first().boundingBox())!;
  const menu = await box('Menu', 'button');
  expect(menu.x).toBeGreaterThanOrEqual(insets.left);
  const call = await box('Appeler', 'link');
  expect(call.x + call.width).toBeLessThanOrEqual(844 - insets.right);
  const chat = await box('Ouvrir le chat', 'button');
  expect(chat.x + chat.width).toBeLessThanOrEqual(844 - insets.right);
  const account = await box('Compte', 'link');
  expect(account.y + account.height).toBeLessThanOrEqual(390 - insets.bottom);
  expect(account.x + account.width).toBeLessThanOrEqual(844 - insets.right);
  expect(chat.y + chat.height).toBeLessThanOrEqual(account.y);
});
