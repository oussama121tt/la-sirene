// E-mails du compte client (4.4) : code d'activation, changement d'adresse,
// mot de passe oublié, confirmations. Jamais de SMS (voir CLAUDE.md).
import { layout, oneLine, type RenderedEmail } from './layout.js';

export interface CodeData {
  code: string;
}

export function parseCode(data: unknown): CodeData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!/^\d{6}$/.test(String(value.code))) {
    throw new Error('Code invalide.');
  }
  return { code: String(value.code) };
}

export function accountVerifyCode(data: unknown): RenderedEmail {
  const { code } = parseCode(data);
  return layout({
    subject: 'Votre code de confirmation',
    title: 'Confirmez votre compte',
    paragraphs: [
      `Votre code de confirmation : ${code}`,
      `Il est valable 10 minutes. Si vous n'avez pas demandé de compte, ignorez cet e-mail.`,
    ],
  });
}

export function emailChangeCode(data: unknown): RenderedEmail {
  const { code } = parseCode(data);
  return layout({
    subject: 'Confirmez votre nouvelle adresse',
    title: 'Nouvelle adresse e-mail',
    paragraphs: [
      `Votre code de confirmation : ${code}`,
      `Il est valable 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
    ],
  });
}

export interface ExistingAccountData {
  loginUrl: string;
}

export function parseExistingAccount(data: unknown): ExistingAccountData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!value.loginUrl) {
    throw new Error('Données invalides.');
  }
  return { loginUrl: oneLine(value.loginUrl, 300) };
}

/** À l'e-mail du titulaire : quelqu'un a tenté de créer un compte avec son adresse. */
export function accountAlreadyExists(data: unknown): RenderedEmail {
  const { loginUrl } = parseExistingAccount(data);
  return layout({
    subject: 'Tentative de création de compte',
    title: 'Vous avez déjà un compte',
    paragraphs: [
      'Quelqu’un a tenté de créer un compte avec votre adresse e-mail.',
      `Vous avez déjà un compte : ${loginUrl}`,
      'Si ce n’est pas vous qui avez fait cette demande, vous pouvez ignorer cet e-mail.',
    ],
  });
}

export interface ResetLinkData {
  resetUrl: string;
}

export function parseResetLink(data: unknown): ResetLinkData {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!value.resetUrl) {
    throw new Error('Données invalides.');
  }
  return { resetUrl: oneLine(value.resetUrl, 300) };
}

export function passwordResetLink(data: unknown): RenderedEmail {
  const { resetUrl } = parseResetLink(data);
  return layout({
    subject: 'Réinitialisation de votre mot de passe',
    title: 'Mot de passe oublié',
    paragraphs: [
      `Pour choisir un nouveau mot de passe : ${resetUrl}`,
      'Ce lien est valable 30 minutes et ne fonctionne qu’une fois. Si vous n’avez rien demandé, ignorez cet e-mail.',
    ],
  });
}

export function passwordResetDone(_data: unknown): RenderedEmail {
  return layout({
    subject: 'Votre mot de passe a été changé',
    title: 'Mot de passe changé',
    paragraphs: [
      'Votre mot de passe vient d’être changé et toutes vos sessions ont été déconnectées.',
      'Si vous n’êtes pas à l’origine de ce changement, contactez-nous immédiatement.',
    ],
  });
}
