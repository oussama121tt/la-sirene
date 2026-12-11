import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { actorOf } from '../common/audit.js';
import type { AdminRequest } from '../auth/http.js';
import { AdminReviewsQueryDto, RejectReviewDto } from './reviews.dto.js';
import { AdminReviewsService } from './admin-reviews.service.js';

@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviews: AdminReviewsService) {}

  @Get()
  list(@Query() query: AdminReviewsQueryDto) {
    return this.reviews.list(query.status);
  }

  @Patch(':id/approve')
  approve(@Param('id') id: string, @Req() request: AdminRequest) {
    return this.reviews.approve(id, actorOf(request));
  }

  @Patch(':id/reject')
  reject(
    @Param('id') id: string,
    @Body() dto: RejectReviewDto,
    @Req() request: AdminRequest,
  ) {
    return this.reviews.reject(id, dto, actorOf(request));
  }
}
