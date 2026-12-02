// Mesures sur le build de production : requêtes du navigateur au chargement de
// l'accueil et poids du JavaScript envoyé. Les chiffres sont affichés, et des
// plafonds empêchent qu'ils dérivent sans qu'on le remarque.
import { expect, test } from '@playwright/test';

test('accueil : requêtes au chargement et poids du JavaScript', async ({
  page,
}) => {
  const requests: { url: string; type: string }[] = [];
  const sent = new Map<string, number>();
  const decoded = new Map<string, number>();
  const types = new Map<string, string>();

  // Le poids réellement envoyé (compressé) vient du protocole du navigateur.
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  session.on('Network.responseReceived', (event) => {
    types.set(event.requestId, event.type);
  });
  session.on('Network.loadingFinished', (event) => {
    if (types.get(event.requestId) === 'Script') {
      sent.set(event.requestId, event.encodedDataLength);
    }
  });
  page.on('request', (request) =>
    requests.push({ url: request.url(), type: request.resourceType() }),
  );
  page.on('response', async (response) => {
    if (response.request().resourceType() === 'script') {
      const body = await response.body().catch(() => Buffer.alloc(0));
      decoded.set(response.url(), body.length);
    }
  });

  await page.goto('/', { waitUntil: 'networkidle' });
  // Une pause : une requête tardive serait comptée.
  await page.waitForTimeout(1500);

  const byType = requests.reduce<Record<string, number>>((count, { type }) => {
    count[type] = (count[type] ?? 0) + 1;
    return count;
  }, {});
  const total = (map: Map<string, number>) =>
    [...map.values()].reduce((sum, value) => sum + value, 0);
  const api = requests.filter(({ url }) =>
    url.startsWith('http://localhost:3001'),
  );
  const report = {
    requetes: requests.length,
    parType: byType,
    versLaBoutique: requests.length - api.length,
    versLApi: api.length,
    javascript: {
      fichiers: byType.script ?? 0,
      octetsEnvoyes: total(sent),
      octetsDecompresses: total(decoded),
    },
  };
  console.log(`MESURES ACCUEIL ${JSON.stringify(report)}`);
  test
    .info()
    .annotations.push({ type: 'mesures', description: JSON.stringify(report) });

  // Aucune requête de données du navigateur : tout vient du rendu serveur
  // (et les liens ne se préchargent pas d'eux-mêmes).
  expect(byType.fetch ?? 0).toBe(0);
  expect(byType.xhr ?? 0).toBe(0);
  // Chez l'API : des images seulement.
  expect(api.every(({ type }) => type === 'image')).toBe(true);
  // Plafonds, avec de la marge sur les mesures actuelles.
  expect(requests.length).toBeLessThan(60);
  expect(total(sent)).toBeLessThan(400_000);
  expect(total(decoded)).toBeLessThan(700_000);
});
