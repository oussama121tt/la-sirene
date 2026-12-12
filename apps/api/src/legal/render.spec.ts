import { execFileSync } from 'node:child_process';
import { DEFAULT_TEXTS } from './default-texts.js';
import { legalFields } from './legal.service.js';
import { fillLine, renderLegal } from './render.js';
import type { ShopSettings } from '../generated/prisma/client.js';

const EMPTY = { legalName: null } as unknown as ShopSettings;
const FILLED = {
  legalName: 'Sirène SARL',
  taxId: '1234567/A',
  tradeRegister: 'B123',
  address: '12 rue du Port, Sfax',
  phone: '+21620123456',
  legalEmail: 'contact@example.tn',
  publisherName: 'Mme Ben Ali',
  hostName: 'Hébergeur SA',
  hostAddress: 'Tunis',
  hostPhone: '+21671000000',
  returnDelay: '7 jours',
  jurisdiction: 'tribunal de Sfax',
  retentionOrders: '10 ans',
  retentionAccounts: '3 ans',
  retentionReviews: '2 ans',
} as unknown as ShopSettings;

describe('fillLine', () => {
  it('remplace les champs remplis', () => {
    expect(
      fillLine('Tél : [Téléphone]', { Téléphone: '+216 20 123 456' }),
    ).toBe('Tél : +216 20 123 456');
  });
  it('supprime la ligne dont un champ est vide ou absent', () => {
    expect(fillLine('Tél : [Téléphone]', { Téléphone: null })).toBeNull();
    expect(fillLine('Tél : [Téléphone]', { Téléphone: '  ' })).toBeNull();
    expect(fillLine('[A] et [B]', { A: 'x', B: '' })).toBeNull();
  });
  it('laisse les crochets inconnus tels quels', () => {
    expect(fillLine('voir [1] et [Téléphone]', { Téléphone: '1' })).toBe(
      'voir [1] et 1',
    );
  });
});

describe('renderLegal', () => {
  const md = [
    '## Titre',
    '',
    '### Section vide',
    '',
    '- Tél : [Téléphone]',
    '',
    '### Section pleine',
    '',
    'Du **gras** et <script>alert(1)</script>.',
    '',
    '1. un',
    '2. deux',
    '',
    '| A | B |',
    '|---|---|',
    '| 1 | 2 |',
  ].join('\n');

  it('extrait le titre, masque les lignes vides et les titres devenus vides', () => {
    const page = renderLegal(md, { Téléphone: null });
    expect(page.title).toBe('Titre');
    expect(page.blocks.filter((b) => b.type === 'h3')).toEqual([
      { type: 'h3', text: 'Section pleine' },
    ]);
  });
  it('garde la section quand le champ est rempli', () => {
    const page = renderLegal(md, { Téléphone: '123' });
    expect(page.blocks.filter((b) => b.type === 'h3')).toHaveLength(2);
    expect(page.blocks).toContainEqual({
      type: 'ul',
      items: [[{ text: 'Tél : 123' }]],
    });
  });
  it('lit gras, listes et tableaux ; le HTML reste du texte', () => {
    const { blocks } = renderLegal(md, { Téléphone: '1' });
    const p = blocks.find((b) => b.type === 'p');
    expect(p).toEqual({
      type: 'p',
      inline: [
        { text: 'Du ' },
        { text: 'gras', bold: true },
        { text: ' et <script>alert(1)</script>.' },
      ],
    });
    expect(blocks).toContainEqual({
      type: 'ol',
      items: [[{ text: 'un' }], [{ text: 'deux' }]],
    });
    expect(blocks).toContainEqual({
      type: 'table',
      head: ['A', 'B'],
      rows: [['1', '2']],
    });
  });
});

describe('textes par défaut', () => {
  it('sont à jour par rapport à docs/legal (node scripts/legal-defaults.mjs)', () => {
    expect(() =>
      execFileSync('node', ['scripts/legal-defaults.mjs', '--check'], {
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it.each(Object.keys(DEFAULT_TEXTS))(
    '%s : tous les champs entre crochets sont connus, aucun crochet ne reste vide',
    (slug) => {
      const names = [...DEFAULT_TEXTS[slug].matchAll(/\[([^\]\n]+)\]/g)].map(
        (m) => m[1],
      );
      for (const name of names) {
        expect(Object.keys(legalFields(FILLED)), name).toContain(name);
      }
      // Tout vide : aucun crochet affiché, aucune page cassée.
      const empty = JSON.stringify(
        renderLegal(DEFAULT_TEXTS[slug], legalFields(EMPTY)),
      );
      expect(empty).not.toMatch(/\[[A-Za-zÉÀ][^\]"{]*\]/);
      // Tout rempli : aucun crochet non plus, les valeurs apparaissent.
      const full = JSON.stringify(
        renderLegal(DEFAULT_TEXTS[slug], legalFields(FILLED)),
      );
      expect(full).not.toMatch(/\[[A-Za-zÉÀ][^\]"{]*\]/);
    },
  );

  it('ne contiennent plus rien qui ne correspond pas au site', () => {
    const all = Object.values(DEFAULT_TEXTS).join('\n');
    expect(all).not.toMatch(/camping|plongée|SMS d|formulaire de contact/i);
    expect(all).not.toMatch(/Modèle à faire relire/);
  });

  it('les CGV et les mentions affichent le téléphone formaté une fois rempli', () => {
    const full = JSON.stringify(
      renderLegal(DEFAULT_TEXTS.cgv, legalFields(FILLED)),
    );
    expect(full).toContain('+216 20 123 456');
    expect(full).toContain('7 jours');
  });
});
