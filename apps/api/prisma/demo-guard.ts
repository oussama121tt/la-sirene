// db:demo-reset efface des données : il ne tourne que sur une base locale.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export function assertLocalDevelopment(env: NodeJS.ProcessEnv) {
  // Absent vaut « production », comme au démarrage de l'API.
  if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') {
    throw new Error(
      'Refusé : NODE_ENV doit valoir « development » (jamais en production).',
    );
  }
  const url = URL.parse(env.DATABASE_URL ?? '');
  if (
    !url ||
    !LOCAL_HOSTS.includes(url.hostname) ||
    // pg laisse un paramètre « host » remplacer l'hôte de l'adresse.
    url.searchParams.has('host') ||
    url.searchParams.has('hostaddr')
  ) {
    throw new Error('Refusé : la base de DATABASE_URL n’est pas locale.');
  }
}
