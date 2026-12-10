// Appliqué explicitement (@UseGuards) aux routes du compte client qui
// exigent une session — jamais global, contrairement à AdminAuthGuard.
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { CUSTOMER_SESSION_COOKIE } from '../auth/http.js';
import type { AdminRequest } from '../auth/http.js';
import { CustomerSessionService } from './customer-session.service.js';

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly sessions: CustomerSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const token = request.cookies?.[CUSTOMER_SESSION_COOKIE];
    const auth = token ? await this.sessions.authenticate(token) : null;
    if (!auth) {
      throw new UnauthorizedException('Authentification requise');
    }
    request.customerAuth = auth;
    return true;
  }
}
