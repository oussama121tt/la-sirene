// Aucun fournisseur SMS n'est branché : le code est seulement journalisé.
// À remplacer avant la mise en production par un vrai envoi (voir le
// journal de session) — ajouter une dépendance n'était pas demandé.
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  async send(phone: string, code: string): Promise<void> {
    this.logger.log(
      `SMS (non envoyé, aucun fournisseur configuré) vers ${phone} : code ${code}`,
    );
  }
}
