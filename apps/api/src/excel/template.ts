// Modèle d'import d'une famille : « Lisez-moi », feuille « Produits » avec
// une ligne d'exemple et des listes déroulantes.
import ExcelJS from 'exceljs';
import type { Definition } from '../attributes/attribute-types.js';
import { addMeta } from './exports.service.js';
import {
  attributeHeader,
  AVAILABILITY_LABELS,
  BOOLEAN_LABELS,
  catalogColumns,
  LISTS_SHEET,
  README_SHEET,
  SEPARATOR,
  STATUS_LABELS,
  type FieldKey,
} from './catalog-columns.js';
import type { CatalogContext } from './catalog-context.js';
import { addTable, escapeText, toBuffer, type CellValue } from './cells.js';
import { MAX_ROWS } from './zip-guard.js';

export const EXAMPLE_CODE = 'NOUVEAU-1';

/** Une valeur acceptée par les règles de la caractéristique. */
function sample(definition: Definition): CellValue {
  switch (definition.type) {
    case 'NUMBER': {
      const value = definition.min ?? Math.min(definition.max ?? 1, 1);
      return value;
    }
    case 'TEXT':
      return 'Exemple';
    case 'BOOLEAN':
      return BOOLEAN_LABELS.false;
    default:
      return definition.options[0]?.label ?? null;
  }
}

const letter = (column: number): string =>
  column > 26
    ? letter(Math.floor((column - 1) / 26)) + letter(((column - 1) % 26) + 1)
    : String.fromCharCode(64 + column);

export async function buildTemplate(
  catalog: CatalogContext,
  familyId: string,
  admin: boolean,
): Promise<Buffer> {
  const root = catalog.rootOf(familyId);
  const attributes = catalog.columnsFor(root.id);
  const { fields, columns } = catalogColumns(attributes, admin);
  const subfamilies = [
    root.name,
    ...catalog.childrenOf(root.id).map((child) => child.name),
  ];
  const techniques = catalog.techniques.map((entry) => catalog.path(entry.id));

  const workbook = new ExcelJS.Workbook();
  const readme = workbook.addWorksheet(README_SHEET);
  readme.getColumn(1).width = 34;
  readme.getColumn(2).width = 100;
  const line = (a: string, b = '', bold = false) => {
    const row = readme.addRow([escapeText(a), escapeText(b)]);
    row.font = { bold };
    row.alignment = { wrapText: true, vertical: 'top' };
  };
  line(`Import — famille « ${root.name} »`, '', true);
  line('Remplissez l’onglet « Produits », puis envoyez le fichier.');
  line('');
  line('Colonne', 'Rôle et format', true);
  for (const field of fields) {
    line(field.header, field.help);
  }
  for (const definition of attributes) {
    const formats: Record<Definition['type'], string> = {
      NUMBER: `Nombre, virgule acceptée, ${definition.decimals} décimale(s) au maximum.`,
      TEXT: 'Texte libre, 200 caractères au maximum.',
      BOOLEAN: 'Oui ou Non.',
      SELECT: `Un choix : ${definition.options.map((o) => o.label).join(', ')}.`,
      MULTISELECT: `Plusieurs choix séparés par « ${SEPARATOR} » : ${definition.options.map((o) => o.label).join(', ')}.`,
    };
    line(
      attributeHeader(definition),
      `${formats[definition.type]}${definition.required ? ' Obligatoire pour publier.' : ''}`,
    );
  }
  line('');
  line('Variantes', '', true);
  line(
    'Regroupement',
    'Les lignes qui ont le même « Code produit » sont les variantes d’un même produit. Les colonnes « (produit) » peuvent n’être remplies que sur la première ligne.',
  );
  line(
    'Cellule vide',
    'Pour un produit existant, une cellule vide ne modifie rien.',
  );
  line('Formules', 'Elles ne sont pas calculées : saisissez les valeurs.');
  line('Photos', 'Elles ne s’importent pas : ajoutez-les sur la fiche.');
  line('');
  line('Exemple', '', true);
  line(
    `${EXAMPLE_CODE} · SKU vide`,
    'Un nouveau produit avec une variante. Une seconde ligne avec le même code ajoute une variante. Supprimez la ligne d’exemple avant d’importer vos produits.',
  );

  const example: Partial<Record<FieldKey, CellValue>> = {
    code: EXAMPLE_CODE,
    name: 'Produit d’exemple à supprimer',
    subfamily: root.name,
    brand: catalog.brands[0]?.name ?? null,
    techniques: techniques[0] ?? null,
    shortDescription: 'Description en une phrase.',
    status: STATUS_LABELS.DRAFT,
    price: 10.5,
    lowStockThreshold: 3,
    availability: AVAILABILITY_LABELS.OUT_OF_STOCK,
    stock: 0,
  };
  const defaults = catalog.definitionsFor(root.id);
  const sheet = addTable(workbook, 'Produits', columns, [
    [
      ...fields.map((field) => example[field.key] ?? null),
      // Les caractéristiques des sous-familles ne vont pas avec la famille.
      ...attributes.map((definition) =>
        defaults.some((entry) => entry.label === definition.label)
          ? sample(definition)
          : null,
      ),
    ],
  ]);

  // Listes déroulantes : sur une feuille cachée (un nom avec une virgule
  // couperait une liste écrite dans la validation).
  const lists = workbook.addWorksheet(LISTS_SHEET, { state: 'hidden' });
  let used = 0;
  const dropdown = (
    column: number,
    values: string[],
    /** Plusieurs choix : la liste propose, sans interdire « a; b ». */
    strict = true,
  ) => {
    if (!values.length) {
      return;
    }
    used += 1;
    values.forEach((value, i) => {
      lists.getCell(i + 1, used).value = escapeText(value);
    });
    const source = letter(used);
    const target = letter(column);
    // « add » accepte une plage : une seule validation par colonne.
    (
      sheet as unknown as {
        dataValidations: { add: (range: string, rule: object) => void };
      }
    ).dataValidations.add(`${target}2:${target}${MAX_ROWS + 1}`, {
      type: 'list',
      allowBlank: true,
      showErrorMessage: strict,
      errorTitle: 'Valeur inconnue',
      error: 'Choisissez dans la liste.',
      formulae: [`'${LISTS_SHEET}'!$${source}$1:$${source}$${values.length}`],
    });
  };
  const position = (key: FieldKey) =>
    fields.findIndex((field) => field.key === key) + 1;
  dropdown(position('subfamily'), subfamilies);
  dropdown(
    position('brand'),
    catalog.brands.map((brand) => brand.name),
  );
  dropdown(position('techniques'), techniques, false);
  dropdown(position('status'), Object.values(STATUS_LABELS));
  dropdown(position('availability'), Object.values(AVAILABILITY_LABELS));
  attributes.forEach((definition, i) => {
    const column = fields.length + i + 1;
    if (definition.type === 'SELECT' || definition.type === 'MULTISELECT') {
      dropdown(
        column,
        definition.options.map((option) => option.label),
        definition.type === 'SELECT',
      );
    } else if (definition.type === 'BOOLEAN') {
      dropdown(column, Object.values(BOOLEAN_LABELS));
    }
  });

  addMeta(workbook, [[sheet.name, root.id]]);
  return toBuffer(workbook);
}
