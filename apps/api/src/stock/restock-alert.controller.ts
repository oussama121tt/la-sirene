import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { assertHuman } from '../common/anti-spam.js';
import { Public } from '../auth/decorators.js';
import { CreateRestockAlertDto } from './restock-alert.dto.js';
import { RestockAlertService } from './restock-alert.service.js';

@Public()
@Controller('stock/variantes/:id/alerte-reappro')
export class RestockAlertController {
  constructor(private readonly alerts: RestockAlertService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(200)
  subscribe(@Param('id') variantId: string, @Body() dto: CreateRestockAlertDto) {
    assertHuman(dto, 1000, 'Demande invalide.');
    return this.alerts.subscribe(variantId, dto.email);
  }
}
