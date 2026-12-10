// E-mails de sécurité du compte admin (4.7) : code de confirmation du
// changement de mot de passe, mot de passe oublié, confirmations. Jamais de
// SMS (voir CLAUDE.md).
import { layout, oneLine, type RenderedEmail } from './layout.js';

export interface AdminCodeData {
  code: string;
}

export function parseAdminCode(data: unknown): AdminCodeData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!/^\d{6}$/.test(String(value.code))) {
    throw new Error('Code invalide.');
  }
  return { code: String(value.code) };
}

export function adminPasswordChangeCode(data: unknown): RenderedEmail {
  const { code } = parseAdminCode(data);
  return layout({
    subject: 'Confirmez le changement de votre mot de passe',
    title: 'Changement de mot de passe',
    paragraphs: [
      `Votre code de confirmation : ${code}`,
      "Il est valable 10 minutes. Si vous n'avez pas demandé ce changement, ignorez cet e-mail et vérifiez votre compte.",
    ],
  });
}

export function adminPasswordChanged(_data: unknown): RenderedEmail {
  return layout({
    subject: 'Votre mot de passe a été modifié',
    title: 'Mot de passe modifié',
    paragraphs: [
      'Votre mot de passe administrateur vient d’être modifié et toutes vos autres sessions ont été déconnectées.',
      'Si vous n’êtes pas à l’origine de ce changement, contactez le propriétaire de la boutique immédiatement.',
    ],
  });
}

export interface AdminResetLinkData {
  resetUrl: string;
}

export function parseAdminResetLink(data: unknown): AdminResetLinkData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!value.resetUrl) {
    throw new Error('Données invalides.');
  }
  return { resetUrl: oneLine(value.resetUrl, 300) };
}

export function adminPasswordResetLink(data: unknown): RenderedEmail {
  const { resetUrl } = parseAdminResetLink(data);
  return layout({
    subject: 'Réinitialisation de votre mot de passe administrateur',
    title: 'Mot de passe oublié',
    paragraphs: [
      `Pour choisir un nouveau mot de passe : ${resetUrl}`,
      'Ce lien est valable 30 minutes et ne fonctionne qu’une fois. Si vous n’avez rien demandé, ignorez cet e-mail.',
    ],
  });
}
