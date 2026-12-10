import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { EmailModule } from '../email/email.module.js';
import { MediaModule } from '../media/media.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { CustomerAuthGuard } from './customer-auth.guard.js';
import { CustomerAuthService } from './customer-auth.service.js';
import { CustomerSessionService } from './customer-session.service.js';
import { EmailCodeService } from './email-code.service.js';

@Module({
  imports: [PrismaModule, EmailModule, MediaModule],
  controllers: [AccountController],
  providers: [
    AccountService,
    CustomerAuthService,
    EmailCodeService,
    CustomerSessionService,
    CustomerAuthGuard,
  ],
  exports: [CustomerSessionService, CustomerAuthGuard],
})
export class AccountModule {}
