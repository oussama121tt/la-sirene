// Rien n'est joignable depuis le réseau par défaut : services Docker et serveurs
// de développement n'écoutent que sur 127.0.0.1 (étape 4.8).
import { readFileSync } from 'node:fs';
import { devHost } from '../../../scripts/dev-host-config.mjs';

describe('exposition réseau', () => {
  it('chaque port publié par docker-compose.yml est lié à 127.0.0.1', () => {
    const compose = readFileSync(
      new URL('../../../docker-compose.yml', import.meta.url),
      'utf8',
    );
    const ports = [...compose.matchAll(/^\s*-\s*"?([^"\n]*\d+:\d+)"?\s*$/gm)]
      .map((match) => match[1])
      .filter((entry) => /^[\d.]*:?\d+:\d+$/.test(entry));
    expect(ports.length).toBeGreaterThan(0);
    for (const entry of ports) {
      expect(entry, entry).toMatch(/^127\.0\.0\.1:/);
    }
  });

  it('DEV_LAN est désactivé par défaut : 127.0.0.1', () => {
    expect(devHost({})).toBe('127.0.0.1');
    expect(devHost({ DEV_LAN: '0' })).toBe('127.0.0.1');
    expect(devHost({ DEV_LAN: 'true' })).toBe('127.0.0.1');
  });

  it('seul DEV_LAN=1 ouvre le serveur de développement au réseau local', () => {
    expect(devHost({ DEV_LAN: '1' })).toBe('0.0.0.0');
  });
});
