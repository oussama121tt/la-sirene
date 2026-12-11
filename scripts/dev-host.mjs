// Démarre `next dev` sur 127.0.0.1, sauf si DEV_LAN=1 (réglage volontaire
// pour tester depuis un téléphone sur le même Wi-Fi) : alors 0.0.0.0, pour
// que l'appareil puisse joindre ce serveur Next. L'API, PostgreSQL et les
// autres services restent sur 127.0.0.1 dans tous les cas (voir
// apps/api/package.json : son propre script `dev` ne passe jamais par ici).
//
// Usage : node ../../scripts/dev-host.mjs <port>
import { spawn } from 'node:child_process';
import { devHost } from './dev-host-config.mjs';

const port = process.argv[2];
if (!port) {
  console.error('Usage : dev-host.mjs <port>');
  process.exit(1);
}

const lan = process.env.DEV_LAN === '1';
const host = devHost();

if (lan) {
  console.log(
    `DEV_LAN=1 : serveur accessible depuis le réseau local (Wi-Fi « Privé » uniquement). Voir le README, section « Tester sur téléphone ».`,
  );
}

// `port` vient de package.json (jamais d'une entrée utilisateur) : la
// commande entière peut être passée au shell sans échappement séparé.
const child = spawn(`next dev -p ${port} -H ${host}`, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
});
child.on('exit', (code) => process.exit(code ?? 0));
