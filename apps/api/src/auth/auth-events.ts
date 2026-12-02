// Point d'extension : ce qui doit réagir à un événement du compte (par exemple
// l'e-mail de confirmation du sprint 4) s'abonne ici, sans toucher à AuthService.
import { Injectable, Logger } from '@nestjs/common';

export interface PasswordChanged {
  userId: string;
  email: string;
  name: string;
  at: Date;
  /** Nombre d'autres sessions révoquées. */
  revokedSessions: number;
}

type Listener<T> = (event: T) => void | Promise<void>;

@Injectable()
export class AuthEvents {
  private readonly logger = new Logger(AuthEvents.name);
  private readonly passwordChanged: Listener<PasswordChanged>[] = [];

  onPasswordChanged(listener: Listener<PasswordChanged>) {
    this.passwordChanged.push(listener);
  }

  /** Appelé après le changement : un abonné en échec ne l'annule jamais. */
  async emitPasswordChanged(event: PasswordChanged) {
    for (const listener of this.passwordChanged) {
      try {
        await listener(event);
      } catch (error) {
        this.logger.error(
          'Un abonné au changement de mot de passe a échoué.',
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }
}
