// Adresse d'écoute de `next dev` : 127.0.0.1, sauf DEV_LAN=1 (réglage
// volontaire pour tester depuis un téléphone). Jamais 0.0.0.0 par défaut.
export function devHost(env = process.env) {
  return env.DEV_LAN === '1' ? '0.0.0.0' : '127.0.0.1';
}
