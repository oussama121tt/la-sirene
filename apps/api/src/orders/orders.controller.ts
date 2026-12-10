import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CustomerSessionService } from '../account/customer-session.service.js';
import { CUSTOMER_SESSION_COOKIE } from '../auth/http.js';
import type { AdminRequest } from '../auth/http.js';
import { Public } from '../auth/decorators.js';
import { IDEMPOTENCY_KEY_UUID } from '../common/idempotency.js';
import { CreateOrderDto } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

// Commande d'invité : aucun compte n'est requis (sprint 4.3). Depuis le
// compte client (sprint 4.4) : si une session client valide accompagne la
// requête, la commande lui est rattachée au passage — jamais obligatoire.
@Public()
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly customerSessions: CustomerSessionService,
  ) {}

  // Draine le stock et peut envoyer un e-mail : plus strict que le défaut.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(201)
  async create(
    @Body() dto: CreateOrderDto,
    @Req() request: AdminRequest,
    @Headers('idempotency-key') key?: string,
  ) {
    if (!key || !IDEMPOTENCY_KEY_UUID.test(key)) {
      throw new BadRequestException(
        'En-tête Idempotency-Key manquant ou invalide (UUID attendu).',
      );
    }
    const token = request.cookies?.[CUSTOMER_SESSION_COOKIE];
    const auth = token ? await this.customerSessions.authenticate(token) : null;
    return this.orders.create(dto, key.toLowerCase(), auth?.customer.id);
  }
}
