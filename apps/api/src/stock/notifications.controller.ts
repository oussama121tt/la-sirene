import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationsQueryDto } from './stock.dto.js';

@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@Query() query: NotificationsQueryDto) {
    return this.notifications.list(query);
  }

  @Get('unread-count')
  unreadCount() {
    return this.notifications.unreadCount();
  }

  // « Lu » vaut pour toute l'équipe.
  @Patch('read-all')
  @Roles('ADMIN', 'EMPLOYE')
  @HttpCode(HttpStatus.NO_CONTENT)
  async readAll(@Req() request: AdminRequest) {
    await this.notifications.readAll(actorOf(request));
  }

  @Patch(':id/read')
  @Roles('ADMIN', 'EMPLOYE')
  @HttpCode(HttpStatus.NO_CONTENT)
  async read(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.notifications.read(id, actorOf(request));
  }
}
