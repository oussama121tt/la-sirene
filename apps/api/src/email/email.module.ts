import { Global, Module } from '@nestjs/common';
import { EmailDeliveryService } from './email-delivery.service.js';
import { EmailTransport } from './email-transport.js';
import { EmailService } from './email.service.js';

@Global()
@Module({
  providers: [EmailService, EmailDeliveryService, EmailTransport],
  exports: [EmailService, EmailDeliveryService, EmailTransport],
})
export class EmailModule {}
