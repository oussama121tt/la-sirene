import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AdminRequest } from '../auth/http.js';

export const CustomerAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AdminRequest>().customerAuth,
);
