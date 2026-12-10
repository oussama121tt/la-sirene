// Lit le dernier e-mail envoyé à une adresse, via l'API de Mailpit
// (boîte de développement, voir docker-compose.yml). Jamais utilisé en
// production : seulement pour les tests e2e.
const MAILPIT_URL = 'http://localhost:8025';

interface MailpitSummary {
  messages: { ID: string; To: { Address: string }[] }[];
}

/** Attend le prochain e-mail à `to`, et renvoie son code à 6 chiffres. */
export async function readVerificationCode(
  to: string,
  timeoutMs = 10_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const list = (await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    ).then((r) => r.json())) as MailpitSummary;
    const message = list.messages[0];
    if (message) {
      const full = (await fetch(
        `${MAILPIT_URL}/api/v1/message/${message.ID}`,
      ).then((r) => r.json())) as { Text: string };
      const match = /\b(\d{6})\b/.exec(full.Text);
      if (match) {
        return match[1];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Aucun e-mail reçu pour ${to} dans le délai.`);
}

/** Vide la boîte avant un test, pour ne lire que le prochain e-mail. */
export async function clearMailbox(): Promise<void> {
  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: 'DELETE' });
}
