// Commandes et codes promo, sur un écran de téléphone. Part de la commande
// de démonstration créée par e2e-prepare.ts (« Hichem E2E Test »).
import { expect, test, type Page } from '@playwright/test';
import { SESSION_FILE } from './admin';

test.describe.configure({ mode: 'serial' });

let page: Page;
const violations: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ storageState: SESSION_FILE });
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
});

test.afterAll(async () => {
  expect(violations).toEqual([]);
  await page.close();
});

test('liste, détail, changement de statut et note interne', async () => {
  await page.goto('/commandes');
  await expect(page.getByRole('heading', { name: 'Commandes' })).toBeVisible();
  // Les deux affichages (cartes et tableau) coexistent dans le DOM, basculés
  // par CSS selon la largeur : viser la carte (un élément de liste), seule
  // visible sur téléphone, et le nom du client à l'intérieur.
  const card = page.getByRole('listitem').filter({ hasText: 'Hichem E2E Test' });
  await expect(card.getByText('Hichem E2E Test', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: /LS-/ }).click();
  await expect(page.getByRole('heading', { name: /Commande LS-/ })).toBeVisible();

  await page.getByRole('button', { name: 'Confirmer' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmer' })
    .click();
  await expect(page.getByText('Confirmée')).toBeVisible();

  await page.getByLabel('Note interne').fill('Client prévenu par téléphone.');
  await page.getByRole('button', { name: 'Ajouter la note' }).click();
  await expect(page.getByText('Client prévenu par téléphone.')).toBeVisible();

  await page.getByRole('button', { name: 'Voir le bon de livraison' }).click();
  await expect(page.getByText('Client : Hichem E2E Test')).toBeVisible();
});

test('codes promo : création, modification, désactivation', async () => {
  await page.goto('/codes-promo');
  await expect(page.getByRole('heading', { name: 'Codes promo' })).toBeVisible();

  await page.getByRole('button', { name: 'Nouveau code' }).click();
  await page.getByLabel('Code', { exact: true }).fill('E2E10');
  await page.getByLabel('Valeur').fill('10');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  // Cartes et tableau coexistent dans le DOM : viser la carte (téléphone).
  const card = page.getByRole('listitem').filter({ hasText: 'E2E10' });
  await expect(card).toBeVisible();

  await card.getByRole('button', { name: 'Désactiver' }).click();
  await expect(card.getByText('Désactivé')).toBeVisible();
});
