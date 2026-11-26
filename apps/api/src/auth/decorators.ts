import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { AdminRole } from '../generated/prisma/client.js';
import type { AdminRequest } from './http.js';

export const IS_PUBLIC = 'admin:public';
export const ROLES = 'admin:roles';

/** Ouvre une route admin à tous. À utiliser avec parcimonie. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES, roles);

export const Auth = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AdminRequest>().auth,
);
