// Le registre des modèles : un nom, une fonction qui valide les données et
// rédige le message en français. Les modèles des commandes et des comptes
// s'ajoutent ici.
import type { RenderedEmail } from './layout.js';
import {
  accountAlreadyExists,
  accountVerifyCode,
  emailChangeCode,
  passwordResetDone,
  passwordResetLink,
} from './account.js';
import { newOrderAlert, orderCancelled, orderReceived, orderShipped } from './order.js';
import { backInStock, lowStock, outOfStock } from './stock-alert.js';
import { contactMessage } from './contact.js';
import {
  adminPasswordChangeCode,
  adminPasswordChanged,
  adminPasswordResetLink,
} from './admin.js';

export const TEMPLATES = {
  'stock-bas': lowStock,
  'rupture-de-stock': outOfStock,
  'commande-recue': orderReceived,
  'commande-expediee': orderShipped,
  'commande-annulee': orderCancelled,
  'nouvelle-commande': newOrderAlert,
  'produit-de-retour': backInStock,
  'message-contact': contactMessage,
  'compte-code-confirmation': accountVerifyCode,
  'compte-deja-existant': accountAlreadyExists,
  'compte-changement-email': emailChangeCode,
  'compte-mot-de-passe-oublie': passwordResetLink,
  'compte-mot-de-passe-change': passwordResetDone,
  'admin-code-changement-mot-de-passe': adminPasswordChangeCode,
  'admin-mot-de-passe-change': adminPasswordChanged,
  'admin-mot-de-passe-oublie': adminPasswordResetLink,
} as const satisfies Record<string, (data: unknown) => RenderedEmail>;

export type EmailTemplate = keyof typeof TEMPLATES;

export const isTemplate = (name: string): name is EmailTemplate =>
  Object.hasOwn(TEMPLATES, name);

export function render(template: EmailTemplate, data: unknown): RenderedEmail {
  return TEMPLATES[template](data);
}
