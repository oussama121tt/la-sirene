import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AdminRole } from '../generated/prisma/client.js';
import { ROLES } from './decorators.js';
import type { AdminRequest } from './http.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<AdminRole[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles) {
      return true;
    }
    const { auth } = context.switchToHttp().getRequest<AdminRequest>();
    if (!auth || !roles.includes(auth.user.role)) {
      throw new ForbiddenException('Accès refusé');
    }
    return true;
  }
}
