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

@Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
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

  // Marquer comme lu change l'état pour tous : pas pour SUPPORT.
  @Patch('read-all')
  @Roles('ADMIN', 'CATALOG', 'PREPARATION')
  @HttpCode(HttpStatus.NO_CONTENT)
  async readAll(@Req() request: AdminRequest) {
    await this.notifications.readAll(actorOf(request));
  }

  @Patch(':id/read')
  @Roles('ADMIN', 'CATALOG', 'PREPARATION')
  @HttpCode(HttpStatus.NO_CONTENT)
  async read(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.notifications.read(id, actorOf(request));
  }
}
