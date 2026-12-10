import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { AddNoteDto, ChangeStatusDto, OrdersQueryDto } from './admin-orders.dto.js';
import { AdminOrdersService } from './admin-orders.service.js';

/** Toute l'équipe (ADMIN et EMPLOYE) gère les commandes à part égale. */
@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Get()
  list(@Query() query: OrdersQueryDto) {
    return this.orders.list(query);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.orders.detail(id);
  }

  @Patch(':id/status')
  async changeStatus(
    @Param('id') id: string,
    @Body() body: ChangeStatusDto,
    @Req() request: AdminRequest,
  ) {
    await this.orders.changeStatus(id, body, actorOf(request));
    return this.orders.detail(id);
  }

  @Post(':id/notes')
  @HttpCode(HttpStatus.OK)
  async addNote(
    @Param('id') id: string,
    @Body() body: AddNoteDto,
    @Req() request: AdminRequest,
  ) {
    await this.orders.addNote(id, body, actorOf(request));
    return this.orders.detail(id);
  }
}
