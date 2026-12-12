// La bannière de l'accueil : photos ajoutées par l'administrateur (fondu,
// pause, mouvement réduit), et visibles sans redémarrage ; les onglets de
// l'en-tête, sur ordinateur.
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import { E2E_API_URL } from '../../../packages/config/e2e-env';

const ADMIN = { email: 'e2e@example.com', password: 'Sirene2026' };
const ADMIN_ORIGIN = 'http://localhost:3002';
const HERO = `${E2E_API_URL}/api/admin/settings/hero`;

async function session(request: APIRequestContext) {
  const csrf = await request.get(`${E2E_API_URL}/api/admin/auth/csrf`, {
    headers: { Origin: ADMIN_ORIGIN },
  });
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  return { Origin: ADMIN_ORIGIN, 'x-csrf-token': csrfToken };
}

async function login(request: APIRequestContext) {
  const headers = await session(request);
  const login = await request.post(`${E2E_API_URL}/api/admin/auth/login`, {
    headers,
    data: ADMIN,
  });
  expect(login.status()).toBe(200);
  return headers;
}

// Une vraie photo (via un canvas) : un 1x1 fabriqué à la main n'est pas un
// JPEG/PNG valide pour le décodeur du serveur (sharp/libpng le refuse).
async function photo(page: Page, color: string) {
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

async function setHero(
  page: Page,
  request: APIRequestContext,
  headers: Record<string, string>,
  slot: 1 | 2 | 3,
) {
  const colors = { 1: '#144e76', 2: '#0d7b95', 3: '#1f8a70' } as const;
  const response = await request.put(`${HERO}/${slot}`, {
    headers,
    multipart: { file: await photo(page, colors[slot]) },
  });
  expect(response.status(), await response.text()).toBe(200);
}

async function removeHero(
  request: APIRequestContext,
  headers: Record<string, string>,
  slot: 1 | 2 | 3,
) {
  await request.delete(`${HERO}/${slot}`, { headers });
}

const bannerImages = (page: Page) =>
  page.getByRole('region', { name: "L'aventure commence ici." }).locator('img');

test.describe('bannière de l’accueil', () => {
  test('une photo ajoutée, remplacée puis supprimée : visible sans redémarrage', async ({
    page,
    request,
  }) => {
    const headers = await login(request);
    try {
      await setHero(page, request, headers, 1);
      await expect
        .poll(
          async () => {
            await page.goto('/');
            return bannerImages(page).count();
          },
          { timeout: 15_000 },
        )
        .toBeGreaterThan(0);
      const first = await bannerImages(page).first().getAttribute('src');

      await setHero(page, request, headers, 1);
      await expect
        .poll(async () => {
          await page.goto('/');
          return bannerImages(page).first().getAttribute('src');
        })
        .not.toBe(first);
    } finally {
      await removeHero(request, headers, 1);
    }

    await expect
      .poll(async () => {
        await page.goto('/');
        return bannerImages(page).count();
      })
      .toBe(0);
  });

  test('3 photos : fondu, bouton pause, mouvement réduit', async ({
    page,
    request,
  }) => {
    const headers = await login(request);
    try {
      await setHero(page, request, headers, 1);
      await setHero(page, request, headers, 2);
      await setHero(page, request, headers, 3);
      await expect
        .poll(
          async () => {
            await page.goto('/');
            return bannerImages(page).count();
          },
          { timeout: 15_000 },
        )
        .toBe(3);

      const banner = page.getByRole('region', {
        name: "L'aventure commence ici.",
      });
      await expect(bannerImages(page).nth(1)).toHaveClass(/hero-slide-3/);
      await expect(bannerImages(page).nth(2)).toHaveClass(/hero-slide-3/);

      const pause = banner.getByRole('button', {
        name: 'Mettre les photos en pause',
      });
      await expect(pause).toBeVisible();
      await pause.click();
      await expect(
        banner.getByRole('button', {
          name: 'Relancer le défilement des photos',
        }),
      ).toBeVisible();

      // Mouvement réduit : seule la première photo reste, sans fondu.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect
        .poll(() =>
          bannerImages(page)
            .nth(1)
            .evaluate((img) => getComputedStyle(img).animationName),
        )
        .toBe('none');
    } finally {
      await removeHero(request, headers, 1);
      await removeHero(request, headers, 2);
      await removeHero(request, headers, 3);
    }
  });
});

test.describe('onglets de l’en-tête, sur ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false });

  test('l’onglet de la page affichée est actif', async ({ page }) => {
    await page.goto('/categories');
    const nav = page.getByRole('navigation', { name: 'Pages' });
    const active = nav.getByRole('link', { name: 'Catégories' });
    await expect(active).toHaveAttribute('aria-current', 'page');
    await expect(
      nav.getByRole('link', { name: 'Accueil' }),
    ).not.toHaveAttribute('aria-current', 'page');
  });
});
