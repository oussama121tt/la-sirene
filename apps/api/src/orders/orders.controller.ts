import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators.js';
import { IDEMPOTENCY_KEY_UUID } from '../common/idempotency.js';
import { CreateOrderDto } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

// Commande d'invité : aucun compte n'est requis (sprint 4.3). Le compte
// client, quand il existera (sprint 4.4), pourra rattacher ses commandes
// passées par adresse, mais n'est jamais obligatoire pour commander.
@Public()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  // Draine le stock et peut envoyer un e-mail : plus strict que le défaut.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(201)
  create(
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') key?: string,
  ) {
    if (!key || !IDEMPOTENCY_KEY_UUID.test(key)) {
      throw new BadRequestException(
        'En-tête Idempotency-Key manquant ou invalide (UUID attendu).',
      );
    }
    return this.orders.create(dto, key.toLowerCase());
  }
}
