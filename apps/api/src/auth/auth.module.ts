import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthEvents } from './auth-events.js';
import { AuthService } from './auth.service.js';
import { ShopCsrfController } from './shop-csrf.controller.js';
import { SessionService } from './session.service.js';

@Module({
  controllers: [AuthController, ShopCsrfController],
  providers: [AuthService, SessionService, AuthEvents],
  exports: [SessionService, AuthEvents],
})
export class AuthModule {}
