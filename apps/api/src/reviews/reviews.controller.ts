import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CustomerAuth } from '../account/decorators.js';
import { CustomerAuthGuard } from '../account/customer-auth.guard.js';
import type { CustomerAuthContext } from '../auth/http.js';
import {
  CreateReviewDto,
  ReviewsQueryDto,
  UpdateReviewDto,
} from './reviews.dto.js';
import { ReviewsService } from './reviews.service.js';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Query() query: ReviewsQueryDto) {
    return this.reviews.publicList(query.product, query.page);
  }

  @UseGuards(CustomerAuthGuard)
  @Get('mine')
  mine(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Query('product') productId: string,
  ) {
    return this.reviews.mine(customer.id, productId);
  }

  @UseGuards(CustomerAuthGuard)
  @Post()
  create(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Patch(':id')
  update(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('id') id: string,
    @Body() dto: UpdateReviewDto,
  ) {
    return this.reviews.update(customer.id, id, dto);
  }
}
