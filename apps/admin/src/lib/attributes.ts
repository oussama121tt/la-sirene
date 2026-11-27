import { api } from './api';

export type AttributeType =
  'NUMBER' | 'TEXT' | 'SELECT' | 'MULTISELECT' | 'BOOLEAN';
export type AttributeLevel = 'PRODUCT' | 'VARIANT';

export const TYPE_NAMES: Record<AttributeType, string> = {
  NUMBER: 'Nombre',
  TEXT: 'Texte',
  SELECT: 'Un choix',
  MULTISELECT: 'Plusieurs choix',
  BOOLEAN: 'Oui / non',
};

export const UNITS = ['m', 'cm', 'mm', 'g', 'kg', 'lb', 'L'];

export interface AttributeOption {
  id: string;
  label: string;
}

/** Ce qu'il faut pour saisir une valeur. */
export interface AttributeDefinition {
  key: string;
  label: string;
  type: AttributeType;
  unit: string | null;
  required: boolean;
  options: AttributeOption[];
  decimals: number;
}

export interface Attribute extends AttributeDefinition {
  id: string;
  level: AttributeLevel;
  min: number | null;
  max: number | null;
  filterable: boolean;
  inherited: boolean;
  inheritedFrom: string | null;
}

export interface AttributeList {
  category: { id: string; name: string };
  attributes: Attribute[];
}

export interface AttributeInput {
  label: string;
  type: AttributeType;
  level: AttributeLevel;
  unit: string | null;
  min: string | null;
  max: string | null;
  decimals: number;
  options: { id?: string; label: string }[];
  filterable: boolean;
  required: boolean;
}

const base = (categoryId: string) =>
  `/api/admin/categories/${encodeURIComponent(categoryId)}/attributes`;

export const attributesApi = {
  list: (categoryId: string) => api<AttributeList>(base(categoryId)),
  create: (categoryId: string, body: AttributeInput) =>
    api(base(categoryId), { method: 'POST', body }),
  update: (categoryId: string, id: string, body: AttributeInput) =>
    api(`${base(categoryId)}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    }),
  remove: (categoryId: string, id: string) =>
    api(`${base(categoryId)}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  reorder: (categoryId: string, ids: string[]) =>
    api(`${base(categoryId)}/reorder`, { method: 'PATCH', body: { ids } }),
};
