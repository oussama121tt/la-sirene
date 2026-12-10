// Aucun fournisseur SMS n'est branché : le code est seulement journalisé, et
// jamais en clair en production (le code reste un secret à usage unique).
// À remplacer avant la mise en production par un vrai envoi (voir le
// journal de session) — ajouter une dépendance n'était pas demandé.
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.validation.js';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly production: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  async send(phone: string, code: string): Promise<void> {
    this.logger.log(
      this.production
        ? `SMS (non envoyé, aucun fournisseur configuré) vers ${phone}.`
        : `SMS (non envoyé, aucun fournisseur configuré) vers ${phone} : code ${code}`,
    );
  }
}
