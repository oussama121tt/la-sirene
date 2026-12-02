// Le transport d'e-mails (nodemailer, SMTP). Une classe à part pour que les
// tests la remplacent : aucun test n'envoie un vrai message.
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env.validation.js';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class EmailTransport {
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService<Env, true>) {}

  async send(message: OutgoingEmail): Promise<void> {
    await this.transport().sendMail({
      from: this.config.get('MAIL_FROM', { infer: true }),
      ...message,
    });
  }

  private transport(): Transporter {
    if (!this.transporter) {
      const user = this.config.get('SMTP_USER', { infer: true });
      this.transporter = nodemailer.createTransport({
        host: this.config.get('SMTP_HOST', { infer: true }),
        port: this.config.get('SMTP_PORT', { infer: true }),
        secure: this.config.get('SMTP_SECURE', { infer: true }),
        auth: user
          ? { user, pass: this.config.get('SMTP_PASSWORD', { infer: true }) }
          : undefined,
        // Un serveur qui ne répond pas ne bloque pas le worker indéfiniment.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
    }
    return this.transporter;
  }
}
