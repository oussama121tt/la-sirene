import { NestFastifyApplication } from '@nestjs/platform-fastify';
import ExcelJS from 'exceljs';
import type { Response } from 'supertest';
import { vi } from 'vitest';
import { seedDemo } from '../prisma/demo-data.js';
import { seed } from '../prisma/seed-data.js';
import type { AdminRole } from '../src/generated/prisma/client.js';
import { StorageService } from '../src/media/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createClient, createUser, ORIGIN } from './admin-helpers.js';
import { resetCatalog } from './catalog-reset.js';
import { snapshotCatalog } from './catalog-snapshot.js';
import { adminClient } from './catalog-helpers.js';
import { createTestApp } from './create-test-app.js';

const EXPORTS = '/api/admin/exports';
const IMPORTS = '/api/admin/imports';

type Client = Awaited<ReturnType<typeof createClient>>;
type Value = string | number | boolean | null;
/** Une ligne, par début du titre de colonne : « Nom », « Prix de vente ». */
type Line = Record<string, Value>;

const binary = (res: Response, done: (e: Error | null, b: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

async function open(content: Buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(content as unknown as ArrayBuffer);
  return workbook;
}

const headers = (sheet: ExcelJS.Worksheet) =>
  (sheet.getRow(1).values as string[]).slice(1);

const column = (sheet: ExcelJS.Worksheet, label: string) => {
  const at = headers(sheet).findIndex(
    (header) => header === label || header.startsWith(`${label} (`),
  );
  if (at < 0) {
    throw new Error(`Colonne absente : ${label}`);
  }
  return at + 1;
};

const read = (sheet: ExcelJS.Worksheet): Record<string, unknown>[] => {
  const names = headers(sheet);
  const rows: Record<string, unknown>[] = [];
  sheet.eachRow((row, number) => {
    if (number > 1) {
      rows.push(
        Object.fromEntries(
          names.map((name, i) => [
            name.replace(/ \(.*\)$/, ''),
            row.getCell(i + 1).value,
          ]),
        ),
      );
    }
  });
  return rows;
};

describe('Import et export Excel (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof adminClient>>;
  const others = {} as Record<Exclude<AdminRole, 'ADMIN'>, Client>;

  let catalog: Awaited<ReturnType<typeof snapshotCatalog>>;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await adminClient(app);
    for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
      const user = await createUser(prisma, role);
      others[role] = await createClient(app);
      await others[role].login(user.email).expect(200);
    }
    // Catégories, marques, caractéristiques et produits de démonstration,
    // préparés une fois : chaque test repart de cette copie.
    await resetCatalog(prisma);
    await seed(prisma);
    await seedDemo(prisma, app.get(StorageService));
    catalog = await snapshotCatalog(prisma);
  });

  beforeEach(() => catalog.restore());

  afterAll(async () => {
    await catalog.drop();
    await resetCatalog(prisma);
    await app.close();
  });

  const family = async (slug: string) =>
    (await prisma.category.findUniqueOrThrow({ where: { slug } })).id;

  const get = async (url: string, client: Client = admin) => {
    const res = await client.get(url).buffer(true).parse(binary).expect(200);
    return { res, content: res.body as Buffer };
  };
  const workbook = async (url: string, client: Client = admin) =>
    open((await get(url, client)).content);

  const upload = (
    url: string,
    content: Buffer,
    client: Client = admin,
    name = 'catalogue.xlsx',
  ) =>
    client.agent
      .post(url)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', client.csrfToken)
      .attach('file', content, name);
  const preview = async (content: Buffer, client: Client = admin) =>
    (await upload(`${IMPORTS}/preview`, content, client).expect(200)).body;
  const confirm = (
    id: string,
    content: Buffer,
    updateStock = false,
    client: Client = admin,
  ) =>
    upload(
      `${IMPORTS}/${id}/confirm?updateStock=${updateStock}`,
      content,
      client,
    );
  /** Aperçu sans erreur puis import. */
  const apply = async (content: Buffer, updateStock = false) => {
    const plan = await preview(content);
    expect(plan.errors).toEqual([]);
    const res = await confirm(plan.previewId, content, updateStock);
    expect(res.body).toMatchObject({ status: 'APPLIED' });
    return { plan, job: res.body };
  };

  /** Le modèle d'une famille, rempli avec ces lignes. */
  async function filled(slug: string, lines: Line[], client: Client = admin) {
    const book = await workbook(
      `${IMPORTS}/template?familyId=${await family(slug)}`,
      client,
    );
    const sheet = book.getWorksheet('Produits')!;
    sheet.spliceRows(2, 1);
    lines.forEach((line, i) => {
      for (const [label, value] of Object.entries(line)) {
        sheet.getRow(i + 2).getCell(column(sheet, label)).value = value;
      }
    });
    return Buffer.from(await book.xlsx.writeBuffer());
  }

  const rod = (code: string, extra: Line = {}): Line => ({
    'Code produit': code,
    Nom: 'Canne import',
    Marque: 'Akami',
    'Prix de vente': 100,
    ...extra,
  });
  const product = (name: string) =>
    prisma.product.findFirstOrThrow({
      where: { name },
      include: {
        variants: { orderBy: { position: 'asc' } },
        categories: { include: { category: true } },
      },
    });
  const codeOf = async (name: string) => {
    const found = await product(name);
    return `CAN-${String(found.number).padStart(4, '0')}`;
  };

  describe('exports', () => {
    it('catalogue : un onglet par famille, une ligne par variante', async () => {
      const { res, content } = await get(`${EXPORTS}/catalog`);
      expect(res.headers['content-type']).toContain('spreadsheetml');
      expect(res.headers['content-disposition']).toMatch(
        /^attachment; filename="la-sirene-catalogue-\d{4}-\d{2}-\d{2}\.xlsx"$/,
      );
      const book = await open(content);
      const visible = book.worksheets.filter((s) => s.state === 'visible');
      expect(visible.map((sheet) => sheet.name)).toEqual([
        'Cannes',
        'Moulinets',
        'Leurres',
        'Hameçons et montages',
        'Perles et accessoires de montag',
        'Accessoires',
        'Bagagerie',
      ]);

      const cannes = book.getWorksheet('Cannes')!;
      expect(headers(cannes).slice(0, 3)).toEqual([
        'Code produit (produit)',
        'Nom (produit)',
        'Sous-famille (produit)',
      ]);
      expect(headers(cannes)).toContain('Longueur (variante, m)');
      expect(headers(cannes)).toContain('Matériau (produit)');
      expect(headers(cannes)).toContain('Prix d’achat (variante, ADMIN)');
      expect(cannes.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
      expect(cannes.getRow(1).font).toMatchObject({ bold: true });
      expect(cannes.getColumn(column(cannes, 'Prix de vente')).numFmt).toBe(
        '0.000',
      );

      const rows = read(cannes);
      expect(rows).toHaveLength(10);
      expect(rows[0]).toMatchObject({
        Nom: 'Canne surfcasting Alcedo Ocean',
        'Sous-famille': 'Cannes',
        Marque: 'Alcedo',
        Techniques: 'Surfcasting',
        Statut: 'Publié',
        'Prix de vente': 189.9,
        'Prix barré': 219,
        'Prix d’achat': 120,
        Stock: 8,
        Longueur: 4.2,
        Matériau: 'Carbone',
        // La description commence par un texte, la liste suit.
        'Description longue':
          'Pour la pêche depuis la plage.\n\n- Trois brins\n- Porte-moulinet vissé',
      });
      expect(rows[0]['Code produit']).toMatch(/^CAN-\d{4,}$/);
    });

    it('filtre par statut, famille et marque', async () => {
      const names = async (query: string) =>
        (await workbook(`${EXPORTS}/catalog?${query}`)).worksheets
          .filter((sheet) => sheet.state === 'visible')
          .map((sheet) => sheet.name);
      expect(await names('status=DRAFT')).toEqual(['Cannes']);
      expect(await names(`familyId=${await family('moulinets')}`)).toEqual([
        'Moulinets',
      ]);
      expect(await names('brandId=aucune')).toEqual(['Catalogue']);
      await admin.get(`${EXPORTS}/catalog?status=X`).expect(400);
    });

    it('réserve le prix d’achat et la valeur à ADMIN', async () => {
      for (const role of ['CATALOG', 'PREPARATION', 'SUPPORT'] as const) {
        const book = await workbook(`${EXPORTS}/catalog`, others[role]);
        for (const sheet of book.worksheets) {
          expect(
            headers(sheet).some((header) => header.includes('achat')),
          ).toBe(false);
        }
        const stock = await workbook(`${EXPORTS}/stock`, others[role]);
        expect(headers(stock.worksheets[0])).not.toContain(
          'Valeur au prix d’achat (DT)',
        );
      }
      const stock = await workbook(`${EXPORTS}/stock`);
      expect(headers(stock.worksheets[0])).toContain(
        'Valeur au prix d’achat (DT)',
      );
      await others.SUPPORT.get(`${EXPORTS}/movements`).expect(403);
      await others.PREPARATION.get(`${EXPORTS}/movements`).expect(200);
    });

    it('état du stock : une ligne par variante', async () => {
      const [sheet] = (await workbook(`${EXPORTS}/stock`)).worksheets;
      const rows = read(sheet);
      expect(rows).toHaveLength(39);
      expect(
        rows.find((r) => String(r.SKU).includes('-CAN-') && r.Stock === 8),
      ).toMatchObject({
        Produit: 'Canne surfcasting Alcedo Ocean',
        Variante: '4,20 m · 200 g',
        'Seuil d’alerte': 3,
        État: 'En stock',
        // 8 × 120,000.
        // « (DT) » est retiré avec les autres précisions entre parenthèses.
        'Valeur au prix d’achat': 960,
      });
    });

    it('historique : filtres et dates à l’heure de Tunis', async () => {
      await prisma.stockMovement.updateMany({
        data: { createdAt: new Date('2026-03-01T23:30:00.000Z') },
      });
      const [sheet] = (
        await workbook(`${EXPORTS}/movements?from=2026-03-02&to=2026-03-02`)
      ).worksheets;
      const rows = read(sheet);
      expect(rows).toHaveLength(37);
      // 23 h 30 UTC : le lendemain à 0 h 30 à Tunis.
      expect((rows[0].Date as Date).toISOString()).toBe(
        '2026-03-02T00:30:00.000Z',
      );
      expect(sheet.getColumn(1).numFmt).toBe('dd/mm/yyyy hh:mm');
      expect(rows[0]).toMatchObject({
        Raison: 'Correction',
        Motif: 'Stock initial',
      });
      const none = await workbook(`${EXPORTS}/movements?reason=SALE`);
      expect(read(none.worksheets[0])).toEqual([]);
    });

    it('neutralise l’injection de formule', async () => {
      await prisma.product.updateMany({
        where: { slug: 'accessoire-sele-clip' },
        data: {
          name: '=1+1',
          shortDescription: '@SUM(A1)',
          description: '- une liste',
        },
      });
      const book = await workbook(
        `${EXPORTS}/catalog?familyId=${await family('accessoires')}`,
      );
      const sheet = book.getWorksheet('Accessoires')!;
      const cell = (label: string) =>
        sheet.getRow(2).getCell(column(sheet, label));
      expect(cell('Nom').value).toBe("'=1+1");
      expect(cell('Nom').type).toBe(ExcelJS.ValueType.String);
      expect(cell('Description courte').value).toBe("'@SUM(A1)");
      expect(cell('Description longue').value).toBe("'- une liste");
      const [stock] = (await workbook(`${EXPORTS}/stock`)).worksheets;
      expect(read(stock).map((row) => row.Produit)).toContain("'=1+1");
    });
  });

  describe('modèle', () => {
    it('contient « Lisez-moi », les en-têtes, les listes et un exemple', async () => {
      const book = await workbook(
        `${IMPORTS}/template?familyId=${await family('cannes')}`,
      );
      expect(book.worksheets.map((s) => [s.name, s.state])).toEqual([
        ['Lisez-moi', 'visible'],
        ['Produits', 'visible'],
        ['_listes', 'hidden'],
        ['_la-sirene', 'veryHidden'],
      ]);
      const sheet = book.getWorksheet('Produits')!;
      expect(headers(sheet).slice(0, 16)).toEqual([
        'Code produit (produit)',
        'Nom (produit)',
        'Sous-famille (produit)',
        'Marque (produit)',
        'Techniques (produit)',
        'Description courte (produit)',
        'Description longue (produit)',
        'Statut (produit)',
        'SKU (variante)',
        'Code-barres (variante)',
        'Prix de vente (variante)',
        'Prix barré (variante)',
        'Prix d’achat (variante, ADMIN)',
        'Seuil d’alerte (variante)',
        'Disponibilité si rupture (variante)',
        'Stock (variante)',
      ]);
      const lists = (label: string) => {
        const rule = sheet
          .getRow(2)
          .getCell(column(sheet, label)).dataValidation;
        return rule?.type === 'list' ? String(rule.formulae?.[0]) : null;
      };
      for (const label of [
        'Sous-famille',
        'Marque',
        'Techniques',
        'Statut',
        'Disponibilité si rupture',
        'Matériau',
        "Type d'assemblage",
      ]) {
        expect(lists(label), label).toMatch(/^'_listes'!\$[A-Z]+\$1:/);
      }
      const readme = book.getWorksheet('Lisez-moi')!;
      const text = readme
        .getSheetValues()
        .flatMap((row) => (Array.isArray(row) ? row : []))
        .map((value) => (typeof value === 'string' ? value : ''))
        .join(' ');
      expect(text).toContain('virgule');
      expect(text).toContain('même « Code produit »');
      expect(text).toContain('Exemple');

      // CATALOG n'a pas la colonne du prix d'achat.
      const limited = await workbook(
        `${IMPORTS}/template?familyId=${await family('cannes')}`,
        others.CATALOG,
      );
      expect(headers(limited.getWorksheet('Produits')!).join()).not.toContain(
        'achat',
      );
      await others.PREPARATION.get(`${IMPORTS}/template?familyId=x`).expect(
        403,
      );
    });

    it.each(['cannes', 'moulinets', 'turluttes', 'accessoires', 'bagagerie'])(
      'la ligne d’exemple de « %s » s’importe sans erreur',
      async (slug) => {
        const { content } = await get(
          `${IMPORTS}/template?familyId=${await family(slug)}`,
        );
        const { plan } = await apply(content);
        expect(plan.counts).toMatchObject({
          productsToCreate: 1,
          variantsToCreate: 1,
          errors: 0,
        });
      },
    );
  });

  describe('import', () => {
    it('aller-retour : réimporter l’export ne change rien', async () => {
      const { content } = await get(`${EXPORTS}/catalog`);
      const before = await prisma.product.findMany({
        orderBy: { number: 'asc' },
        include: { variants: { orderBy: { id: 'asc' } }, categories: true },
      });
      const movements = await prisma.stockMovement.count();

      const { plan, job } = await apply(content, true);

      expect(plan.counts).toEqual({
        rows: 39,
        productsToCreate: 0,
        productsToUpdate: 0,
        variantsToCreate: 0,
        variantsToUpdate: 0,
        stockChanges: 0,
        errors: 0,
      });
      expect(job.result).toMatchObject({
        created: 0,
        updated: 0,
        stockMovements: 0,
      });
      expect(
        await prisma.product.findMany({
          orderBy: { number: 'asc' },
          include: { variants: { orderBy: { id: 'asc' } }, categories: true },
        }),
      ).toEqual(before);
      expect(await prisma.stockMovement.count()).toBe(movements);
    });

    it('crée un produit à plusieurs variantes', async () => {
      const content = await filled('cannes', [
        rod('NOUVEAU-1', {
          Techniques: 'Surfcasting; Spinning',
          'Description longue': 'Une canne.\n\n- légère',
          Matériau: 'carbone',
          'Prix de vente': '1 189,900',
          'Prix d’achat': '90,5',
          Longueur: '4,20',
          Stock: 5,
        }),
        {
          'Code produit': 'NOUVEAU-1',
          'Prix de vente': 209.5,
          Longueur: 4.5,
          'Code-barres': '4006381333931',
        },
      ]);
      const { plan, job } = await apply(content);

      expect(plan.counts).toMatchObject({
        rows: 2,
        productsToCreate: 1,
        variantsToCreate: 2,
      });
      const created = await product('Canne import');
      expect(created.status).toBe('DRAFT');
      expect(created.attributes).toEqual({ materiau: 'carbone' });
      expect(created.categories.map((c) => c.category.slug).sort()).toEqual([
        'cannes',
        'spinning',
        'surfcasting',
      ]);
      const base = `CAN-${String(created.number).padStart(4, '0')}`;
      expect(
        created.variants.map((v) => [
          v.sku,
          v.label,
          v.price?.toFixed(3),
          v.costPrice?.toFixed(3),
          v.stock,
        ]),
      ).toEqual([
        [`${base}-1`, '4,20 m', '1189.900', '90.500', 5],
        [`${base}-2`, '4,50 m', '209.500', undefined, 0],
      ]);
      expect(
        await prisma.stockMovement.findFirst({
          where: { variantId: created.variants[0].id },
        }),
      ).toMatchObject({
        reason: 'ADJUSTMENT',
        motif: 'INITIAL',
        reference: job.result.reference,
      });
      // Les produits importés se retrouvent dans la liste.
      const list = await admin
        .get(`/api/admin/products?importId=${job.id}`)
        .expect(200);
      expect(list.body.items.map((i: { name: string }) => i.name)).toEqual([
        'Canne import',
      ]);
    });

    it('regroupe les invalidations pendant un import de plusieurs produits', async () => {
      const content = await filled('cannes', [rod('BATCH-1'), rod('BATCH-2')]);
      const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) => {
        expect(
          (
            await prisma.importJob.findFirstOrThrow({
              orderBy: { createdAt: 'desc' },
            })
          ).status,
        ).toBe('APPLIED');
        return new Response(null, { status: 200 });
      });
      vi.stubGlobal('fetch', fetchMock);
      try {
        const { plan, job } = await apply(content);
        expect(plan.counts.productsToCreate).toBe(2);
        expect(job.status).toBe('APPLIED');
        await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), {
          timeout: 1000,
        });
        expect(JSON.parse(fetchMock.mock.calls[0]![1].body as string)).toEqual({
          tags: ['catalogue'],
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('met à jour par code et par SKU, sans effacer les cellules vides', async () => {
      const code = await codeOf('Canne surfcasting Alcedo Ocean');
      const before = await product('Canne surfcasting Alcedo Ocean');
      const content = await filled('cannes', [
        {
          'Code produit': code,
          'Description courte': 'Nouveau texte',
          SKU: before.variants[1].sku.toLowerCase(),
          'Prix de vente': '215,000',
        },
        { 'Code produit': code, Longueur: 5, 'Prix de vente': 250 },
      ]);
      const { plan } = await apply(content);

      expect(plan.counts).toMatchObject({
        productsToUpdate: 1,
        variantsToUpdate: 1,
        variantsToCreate: 1,
      });
      const after = await product('Canne surfcasting Alcedo Ocean');
      expect(after).toMatchObject({
        shortDescription: 'Nouveau texte',
        brandId: before.brandId,
        description: before.description,
        attributes: before.attributes,
        status: 'ACTIVE',
      });
      expect(after.variants).toHaveLength(4);
      expect(after.variants[0]).toEqual(before.variants[0]);
      expect(after.variants[1].price?.toFixed(3)).toBe('215.000');
      expect(after.variants[1].stock).toBe(before.variants[1].stock);
      expect(after.variants[3]).toMatchObject({
        label: '5,00 m',
        sku: `${code}-1`,
      });
      expect(after.updatedAt.getTime()).toBeGreaterThan(
        before.updatedAt.getTime(),
      );
    });

    it('lit les choix multiples séparés par « ; » et les booléens', async () => {
      const id = await family('accessoires');
      await prisma.attributeDefinition.createMany({
        data: [
          {
            categoryId: id,
            key: 'usages',
            label: 'Usages',
            type: 'MULTISELECT',
            level: 'PRODUCT',
            options: [
              { id: 'plage', label: 'Plage' },
              { id: 'bateau', label: 'Bateau' },
            ],
            position: 5,
          },
          {
            categoryId: id,
            key: 'pliable',
            label: 'Pliable',
            type: 'BOOLEAN',
            level: 'PRODUCT',
            position: 6,
          },
        ],
      });
      await apply(
        await filled('accessoires', [
          {
            'Code produit': 'A',
            Nom: 'Support',
            Usages: 'Plage ; bateau',
            Pliable: 'oui',
          },
        ]),
      );
      expect((await product('Support')).attributes).toEqual({
        usages: ['plage', 'bateau'],
        pliable: true,
      });
    });

    it('liste les erreurs avec la ligne, la colonne et un message', async () => {
      const existing = await product('Moulinet Alcedo Sea 4000');
      const content = await filled('cannes', [
        rod('P1', { 'Sous-famille': 'Inconnue' }),
        rod('P2', { Matériau: 'Bois', 'Prix de vente': '1,0001' }),
        rod('P3', { SKU: 'AA-1', 'Code-barres': '4006381333932' }),
        rod('P4', { SKU: 'aa-1', Nom: 'B' }),
        rod('P5', { Statut: 'Publié', Longueur: 4 }),
        rod('P6', { SKU: existing.variants[0].sku, Marque: 'Inconnue' }),
        rod('P7', { 'Prix de vente': 10, 'Prix barré': 10 }),
        rod('CAN-9999'),
        { Nom: 'Sans code' },
        rod('P8', { Longueur: 3 }),
        rod('P8', { Longueur: '3,00', Nom: 'Autre nom' }),
      ]);
      const plan = await preview(content);
      const found = plan.errors.map(
        (e: { line: number; column: string; message: string }) =>
          `${e.line} ${e.column.replace(/ \(.*\)$/, '')} : ${e.message}`,
      );
      expect(found).toEqual(
        expect.arrayContaining([
          '2 Sous-famille : Sous-famille inconnue dans « Cannes » : « Inconnue ».',
          '3 Matériau : Option inconnue.',
          expect.stringMatching(/^3 Prix de vente : Saisissez un montant/),
          expect.stringMatching(/^4 Code-barres : Code-barres EAN invalide/),
          '5 SKU : SKU en double dans le fichier.',
          expect.stringMatching(/^5 Nom : Le nom doit contenir/),
          expect.stringMatching(
            /^6 Statut : Publication impossible : Ajoutez au moins une photo\./,
          ),
          '7 SKU : Ce SKU appartient à un autre produit.',
          '7 Marque : Marque inconnue : « Inconnue ».',
          '8 Prix barré : Le prix barré doit être supérieur au prix de vente.',
          expect.stringMatching(/^9 Code produit : Aucun produit « CAN-9999 »/),
          '10 Code produit : Code produit manquant.',
          '12 Nom : Valeur différente de la ligne 11 pour le même produit.',
          '11  : Deux variantes ont les mêmes caractéristiques : distinguez-les.',
        ]),
      );
      expect(plan.counts.errors).toBe(plan.errors.length);
      // Rien n'a été écrit, et l'import est refusé.
      expect(await prisma.product.count()).toBe(17);
      const res = await confirm(plan.previewId, content).expect(409);
      expect(res.body.message).toContain('Corrigez les erreurs');
    });

    it('signale une famille ou une colonne inconnue', async () => {
      const book = new ExcelJS.Workbook();
      book
        .addWorksheet('Planches')
        .addRows([['Code produit (produit)'], ['X']]);
      book.addWorksheet('Cannes').addRows([
        ['Code produit (produit)', 'Couleur du ciel'],
        ['Y', 'bleu'],
      ]);
      const plan = await preview(Buffer.from(await book.xlsx.writeBuffer()));
      const messages = plan.errors.map((e: { message: string }) => e.message);
      expect(messages[0]).toContain('Famille inconnue pour l’onglet');
      expect(messages).toContain('Colonne inconnue : « Couleur du ciel ».');
    });

    it('refuse le prix d’achat envoyé par CATALOG', async () => {
      const content = await filled('cannes', [
        rod('P1', { 'Prix d’achat': 50 }),
      ]);
      const plan = await preview(content, others.CATALOG);
      expect(plan.errors).toEqual([
        {
          sheet: 'Produits',
          line: 2,
          column: 'Prix d’achat (variante, ADMIN)',
          message: 'Seul un administrateur peut saisir le prix d’achat.',
        },
      ]);
      await upload(`${IMPORTS}/preview`, content, others.PREPARATION).expect(
        403,
      );
    });

    it('annule tout si la base a changé depuis l’aperçu', async () => {
      const content = await filled('cannes', [
        rod('A', { SKU: 'ZZ-1' }),
        rod('B', { Nom: 'Seconde', SKU: 'ZZ-2' }),
      ]);
      const plan = await preview(content);
      expect(plan.errors).toEqual([]);
      // Entre-temps, quelqu'un prend le second SKU.
      await prisma.productVariant.updateMany({
        where: { product: { slug: 'sac-akami-tackle' } },
        data: { sku: 'ZZ-2' },
      });

      const res = await confirm(plan.previewId, content).expect(409);

      expect(res.body.message).toContain('rien n’a été importé');
      expect(await prisma.product.count()).toBe(17);
      expect((await prisma.importJob.findFirstOrThrow()).status).toBe(
        'PREVIEWED',
      );
    });

    it('ne touche au stock qu’avec la case, par un mouvement IMPORT et ses alertes', async () => {
      const found = await product('Canne surfcasting Alcedo Ocean');
      const [first] = found.variants;
      const content = await filled('cannes', [
        {
          'Code produit': await codeOf('Canne surfcasting Alcedo Ocean'),
          SKU: first.sku,
          Stock: 2,
        },
      ]);
      const stock = async () =>
        (
          await prisma.productVariant.findUniqueOrThrow({
            where: { id: first.id },
          })
        ).stock;

      // Le catalogue de démonstration a déjà ses alertes (variantes sous le seuil).
      const alerts = await prisma.adminNotification.count();
      expect(alerts).toBeGreaterThan(0);
      const without = await apply(content);
      expect(without.plan.counts).toMatchObject({
        stockChanges: 1,
        variantsToUpdate: 0,
      });
      expect(await stock()).toBe(8);
      expect(await prisma.adminNotification.count()).toBe(alerts);

      const { job } = await apply(content, true);
      expect(await stock()).toBe(2);
      expect(
        await prisma.stockMovement.findFirst({ where: { reason: 'IMPORT' } }),
      ).toMatchObject({
        delta: -6,
        stockBefore: 8,
        stockAfter: 2,
        reference: job.result.reference,
        actorId: admin.id,
      });
      expect(await prisma.adminNotification.count()).toBe(alerts + 1);
      expect(
        await prisma.adminNotification.findMany({
          where: { variantId: first.id },
        }),
      ).toMatchObject([{ type: 'LOW_STOCK', variantId: first.id }]);
    });

    it('refuse un aperçu expiré, d’un autre, ou un fichier différent', async () => {
      const content = await filled('cannes', [rod('A')]);
      const other = await filled('cannes', [rod('B', { Nom: 'Autre' })]);
      const plan = await preview(content);

      const different = await confirm(plan.previewId, other).expect(409);
      expect(different.body.message).toContain('n’est pas celui de l’aperçu');
      await confirm(plan.previewId, content, false, others.CATALOG).expect(404);
      await others.CATALOG.get(
        `${IMPORTS}/${plan.previewId}/errors.xlsx`,
      ).expect(404);
      await prisma.importJob.update({
        where: { id: plan.previewId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const expired = await confirm(plan.previewId, content).expect(410);
      expect(expired.body.message).toContain('Aperçu expiré');
      expect(await prisma.product.count()).toBe(17);
      const history = await admin.get(IMPORTS).expect(200);
      expect(history.body[0].status).toBe('EXPIRED');
    });

    it('n’importe qu’une fois, même confirmé deux fois', async () => {
      const content = await filled('cannes', [rod('A')]);
      const plan = await preview(content);
      const results = await Promise.all([
        confirm(plan.previewId, content),
        confirm(plan.previewId, content),
      ]);
      expect(results.map((res) => res.status)).toEqual([200, 200]);
      expect(await prisma.product.count()).toBe(18);
    });

    it('refuse les fichiers qui ne conviennent pas, et le journalise', async () => {
      const send = (content: Buffer, name?: string) =>
        upload(`${IMPORTS}/preview`, content, admin, name);
      const text = await send(Buffer.from('a;b'), 'a.xlsx').expect(400);
      expect(text.body.errors.file).toContain('classeur Excel');
      await send(Buffer.from('a;b'), 'a.csv').expect(400);
      const big = await send(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
      expect(big.body.errors.file).toContain('5 Mo');
      await admin.post(`${IMPORTS}/preview`).expect(400);
      await admin.agent
        .post(`${IMPORTS}/preview`)
        .set('Origin', ORIGIN)
        .attach('file', Buffer.from('x'), 'a.xlsx')
        .expect(403);
      expect(
        await prisma.auditLog.count({ where: { action: 'IMPORT_REFUSED' } }),
      ).toBe(1);
      expect(await prisma.importJob.count()).toBe(0);
    });

    it('rend le fichier avec une colonne « Erreur » et les fautes surlignées', async () => {
      const content = await filled('cannes', [
        rod('A', { Longueur: 4 }),
        rod('B', { Nom: '=2+2', 'Prix de vente': 'gratuit' }),
      ]);
      const plan = await preview(content);
      const book = await workbook(`${IMPORTS}/${plan.previewId}/errors.xlsx`);
      const sheet = book.getWorksheet('Produits')!;
      expect(headers(sheet).at(-1)).toBe('Erreur');
      const bad = sheet.getRow(3);
      const price = bad.getCell(column(sheet, 'Prix de vente'));
      expect(price.value).toBe('gratuit');
      expect(price.fill).toMatchObject({ pattern: 'solid' });
      expect(bad.getCell(column(sheet, 'Erreur')).value).toContain(
        'Prix de vente (variante) : Saisissez un montant',
      );
      expect(sheet.getRow(2).getCell(column(sheet, 'Erreur')).value).toBeNull();
      expect(bad.getCell(column(sheet, 'Nom')).value).toBe("'=2+2");

      // Corrigé et renvoyé tel quel, colonne « Erreur » comprise.
      price.value = 12;
      const fixed = await preview(Buffer.from(await book.xlsx.writeBuffer()));
      expect(fixed.errors).toEqual([]);
      expect(fixed.counts.productsToCreate).toBe(2);
    });

    it('journalise l’aperçu et l’import : qui, lignes, empreinte, résultat', async () => {
      const content = await filled('cannes', [rod('A')]);
      const { plan } = await apply(content);
      const logs = await prisma.auditLog.findMany({
        where: { entity: 'ImportJob' },
        orderBy: { createdAt: 'asc' },
      });
      expect(logs.map((log) => log.action)).toEqual([
        'IMPORT_PREVIEWED',
        'IMPORT_APPLIED',
      ]);
      expect(logs[1]).toMatchObject({
        actorId: admin.id,
        entityId: plan.previewId,
        after: { sha256: plan.sha256, rows: 1, created: 1 },
      });
      const [job] = (await admin.get(IMPORTS).expect(200)).body;
      expect(job).toMatchObject({
        userName: 'Testeur',
        fileName: 'catalogue.xlsx',
        status: 'APPLIED',
      });
    });
  });

  it('crée un produit pour un code libre qui ressemble à un code', async () => {
    // « LOT » n'est le début d'aucune famille.
    const { plan } = await apply(await filled('cannes', [rod('LOT-1000')]));
    expect(plan.counts.productsToCreate).toBe(1);
  });

  it('traite 5 000 lignes en un temps raisonnable', async () => {
    // 1 250 produits de 4 variantes.
    const lines: Line[] = Array.from({ length: 5000 }, (_, i) => ({
      'Code produit': `LOT-${Math.floor(i / 4)}`,
      Nom: `Article en série ${Math.floor(i / 4)}`,
      Longueur: 1 + (i % 4),
      'Prix de vente': 10 + (i % 7),
      Stock: i % 5,
    }));
    const content = await filled('cannes', lines);
    expect(content.length).toBeLessThan(5 * 1024 * 1024);

    let started = Date.now();
    const plan = await preview(content);
    const previewed = Date.now() - started;
    expect(plan.errors).toEqual([]);

    started = Date.now();
    await confirm(plan.previewId, content).expect(200);
    const applied = Date.now() - started;
    process.stdout.write(
      `DURÉE 5000 lignes (${content.length} octets) : aperçu ${previewed} ms, import ${applied} ms\n`,
    );
    expect(await prisma.productVariant.count()).toBe(5039);
    expect(previewed).toBeLessThan(60_000);
    expect(applied).toBeLessThan(180_000);
  }, 300_000);
});
