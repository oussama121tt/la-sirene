// Message du formulaire de contact, envoyé à l'adresse de la boutique.
import { layout, oneLine, type RenderedEmail } from './layout.js';

export function contactMessage(data: unknown): RenderedEmail {
  const value = (data ?? {}) as Record<string, unknown>;
  if (!value.name || !value.contact || !value.message) {
    throw new Error('Données du message de contact invalides.');
  }
  const name = oneLine(value.name, 80);
  const message = String(value.message)
    .replace(/\r\n/g, '\n')
    .slice(0, 2000)
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  return layout({
    subject: `Message de ${name} (site)`,
    title: 'Nouveau message depuis le formulaire de contact',
    paragraphs: [
      `De : ${name}`,
      `À rappeler ou à écrire : ${oneLine(value.contact, 254)}`,
      ...message,
    ],
  });
}
