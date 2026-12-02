// Mise en page commune des e-mails : du texte et un peu de HTML, sans image
// distante ni suivi. Toute valeur insérée est échappée.

export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

/** Un titre, des paragraphes (déjà du texte brut) et une signature. */
export function layout(options: {
  subject: string;
  title: string;
  paragraphs: string[];
}): RenderedEmail {
  const { subject, title, paragraphs } = options;
  const text = [title, '', ...paragraphs, '', 'La Sirène'].join('\n');
  const html =
    `<!doctype html><html lang="fr"><body style="font-family:Arial,Helvetica,sans-serif;color:#1d2430;max-width:560px;margin:0 auto;padding:16px">` +
    `<h1 style="font-size:20px;color:#144e76">${escapeHtml(title)}</h1>` +
    paragraphs
      .map((p) => `<p style="line-height:1.5">${escapeHtml(p)}</p>`)
      .join('') +
    `<p style="color:#5b6573">La Sirène</p></body></html>`;
  return { subject, text, html };
}

/** Un texte court et propre, pour un objet ou une ligne (jamais de saut de ligne). */
export function oneLine(value: unknown, max = 120): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, max);
}
