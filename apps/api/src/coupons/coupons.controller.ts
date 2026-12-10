import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { CouponsService } from './coupons.service.js';
import { CreateCouponDto, CouponsQueryDto, UpdateCouponDto } from './coupons.dto.js';

/** Toute l'équipe (ADMIN et EMPLOYE) gère les codes promo à part égale. */
@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Get()
  list(@Query() query: CouponsQueryDto) {
    return this.coupons.list(query);
  }

  @Post()
  create(@Body() body: CreateCouponDto, @Req() request: AdminRequest) {
    return this.coupons.create(body, actorOf(request));
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: UpdateCouponDto,
    @Req() request: AdminRequest,
  ) {
    return this.coupons.update(id, body, actorOf(request));
  }
}
