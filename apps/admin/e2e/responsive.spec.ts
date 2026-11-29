// Aucun défilement horizontal, sur aucune page, à aucune largeur.
import { expect, test, type Page } from '@playwright/test';
import { NO_OVERFLOW, overflow } from '../../../packages/config/e2e-overflow';
import {
  ADMIN_ROUTES,
  CHECKED_WIDTHS,
} from '../../../packages/config/e2e-routes';
import { SESSION_FILE } from './admin';
import { downloaded, fill, stubCsrf } from './excel';

const check = async (page: Page, width: number, label: string) =>
  expect(await page.evaluate(overflow, width), label).toEqual(NO_OVERFLOW);

const open = async (page: Page, path: string, heading: string) => {
  await page.goto(path);
  await expect(
    page.getByRole('heading', { name: heading }).first(),
  ).toBeVisible();
};

for (const width of CHECKED_WIDTHS) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('pages publiques', async ({ page }) => {
      for (const route of ADMIN_ROUTES.filter((r) => !r.auth)) {
        await open(page, route.path, route.heading);
        await check(page, width, route.path);
      }
    });

    test.describe('connecté', () => {
      test.use({ storageState: SESSION_FILE });

      test('pages protégées', async ({ page }) => {
        for (const route of ADMIN_ROUTES.filter((r) => r.auth)) {
          if (route.from) {
            await page.goto(route.from.page);
            if (route.from.tab) {
              await page.getByRole('tab', { name: route.from.tab }).click();
            }
            await page.getByRole('link', { name: route.from.link }).click();
            await expect(
              page.getByRole('heading', { name: route.heading }),
            ).toBeVisible();
          } else {
            await open(page, route.path, route.heading);
          }
          await check(page, width, route.path);
        }
      });

      test('formulaires de marque et de caractéristique', async ({ page }) => {
        await open(page, '/marques', 'Marques');
        await page.getByRole('button', { name: 'Modifier Shimano' }).click();
        await check(page, width, 'formulaire de marque');
        await page.keyboard.press('Escape');

        await open(page, '/categories', 'Catégories');
        await page.getByRole('tab', { name: 'Familles' }).click();
        await page
          .getByRole('link', { name: 'Caractéristiques de Cannes' })
          .click();
        // Une liste de choix : le formulaire le plus chargé.
        await page.getByRole('button', { name: 'Modifier Matériau' }).click();
        await expect(page.getByLabel('Nom de l’option 3')).toBeVisible();
        await check(page, width, 'formulaire de caractéristique');
      });

      test('liste et fiche produit, sections ouvertes', async ({ page }) => {
        await open(page, '/produits', 'Produits');
        await check(page, width, 'liste des produits');
        await page.getByRole('button', { name: 'Nouveau produit' }).click();
        await check(page, width, 'nouveau produit');
        await page.keyboard.press('Escape');
        if (width < 1024) {
          await page.getByRole('button', { name: 'Filtres' }).click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await check(page, width, 'panneau des filtres');
          await page.keyboard.press('Escape');
        }

        await page
          .getByRole('link', {
            name: 'Modifier Canne surfcasting Démo Horizon',
          })
          .click();
        await expect(
          page.getByRole('heading', {
            name: 'Canne surfcasting Démo Horizon',
          }),
        ).toBeVisible();
        if (width < 1024) {
          for (const title of [
            'Catégories',
            'Photos',
            'Caractéristiques',
            'Prix et stock',
          ]) {
            await page
              .getByRole('button', { name: title, exact: true })
              .click();
          }
        }
        // Le gestionnaire de photos est bien affiché.
        await expect(page.getByText('2 / 10 photos')).toBeVisible();
        await expect(
          page.getByRole('radio', { name: 'Cannes', exact: true }),
        ).toBeVisible();
        await check(page, width, 'fiche produit');
        await page
          .getByRole('button', { name: /^Modifier la variante 4,20 m/ })
          .click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await check(page, width, 'panneau de variante');
      });

      test('stock : onglets et correction', async ({ page }) => {
        await open(page, '/stock', 'Stock');
        await expect(page.getByText(/^Valeur du stock/)).toBeVisible();
        await check(page, width, 'état du stock');
        await page
          .getByRole('button', { name: /^Corriger Moulinet Démo Mer/ })
          .first()
          .click();
        await check(page, width, 'panneau de correction');
        await page.keyboard.press('Escape');

        await page.getByRole('tab', { name: 'Réception' }).click();
        await page.getByLabel(/^Ajouter un produit/).fill('combinaison');
        await page
          .getByRole('button', { name: /^Ajouter Combinaison/ })
          .first()
          .click();
        await check(page, width, 'réception');

        await page.getByRole('tab', { name: 'Historique' }).click();
        await expect(
          page.getByRole('list', { name: 'Mouvements' }),
        ).toBeVisible();
        await check(page, width, 'historique');
      });

      test('import : aperçu avec des erreurs', async ({ page, context }) => {
        await stubCsrf(context);
        await open(page, '/import-export', 'Import / Export');
        await page
          .getByLabel('Famille du modèle')
          .selectOption({ label: 'Accessoires' });
        const template = await downloaded(page, () =>
          page.getByRole('button', { name: 'Télécharger le modèle' }).click(),
        );
        await page.getByLabel(/^Fichier Excel/).setInputFiles(
          await fill(template.content, {
            'Code produit': 'X',
            Nom: 'Nomtreslongsansespacepourverifierquerienneďeborde',
            Marque: 'Marqueinconnueavecunnomtreslongsansaucunespace',
          }),
        );
        await expect(
          page.getByRole('list', { name: 'Erreurs du fichier' }),
        ).toBeVisible();
        await check(page, width, 'aperçu d’import');
      });

      test('listes, menu et panneaux', async ({ page }) => {
        await open(page, '/categories', 'Catégories');
        // Une famille a un nom très long, sans espace : le pire des cas.
        await page.getByRole('tab', { name: 'Familles' }).click();
        await expect(
          page.getByRole('listitem', { name: /^Anticonstitutionnel/ }),
        ).toBeVisible();
        await check(page, width, 'liste des familles');

        if (width < 1024) {
          await page.getByRole('button', { name: 'Menu' }).click();
          await check(page, width, 'menu');
          await page.keyboard.press('Escape');
        }
        for (const button of [
          /^Modifier Anticonstitutionnel/,
          /^Supprimer Anticonstitutionnel/,
        ]) {
          await page.getByRole('button', { name: button }).click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await check(page, width, String(button));
          await page.keyboard.press('Escape');
        }
      });
    });
  });
}

test.describe('téléphone en paysage', () => {
  test.use({
    viewport: { width: 667, height: 375 },
    storageState: SESSION_FILE,
  });

  test('le formulaire défile et garde ses boutons accessibles', async ({
    page,
  }) => {
    await open(page, '/categories', 'Catégories');
    await page.getByRole('button', { name: 'Modifier Surfcasting' }).click();
    const dialog = page.getByRole('dialog', { name: 'Modifier' });
    const save = dialog.getByRole('button', { name: 'Enregistrer' });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport({ ratio: 1 });
    // L'en-tête reste visible : on peut toujours fermer.
    await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeInViewport(
      { ratio: 1 },
    );
    await check(page, 667, 'paysage');
  });
});
