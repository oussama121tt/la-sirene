import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { CustomerAuthGuard } from './customer-auth.guard.js';
import { CustomerSessionService } from './customer-session.service.js';
import { OtpService } from './otp.service.js';
import { SmsService } from './sms.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AccountController],
  providers: [
    AccountService,
    OtpService,
    SmsService,
    CustomerSessionService,
    CustomerAuthGuard,
  ],
  exports: [CustomerSessionService],
})
export class AccountModule {}
