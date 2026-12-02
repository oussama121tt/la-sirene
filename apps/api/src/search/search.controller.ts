import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators.js';
import { PublicCacheInterceptor } from '../public-catalog/public-cache.interceptor.js';
import { SearchService } from './search.service.js';
import { SuggestQueryDto } from './search.dto.js';

@Public()
@Controller('search')
@UseInterceptors(PublicCacheInterceptor)
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  find(@Query() query: Record<string, unknown>) {
    return this.search.search(query);
  }

  @Get('suggest')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  suggest(@Query() query: SuggestQueryDto) {
    return this.search.suggest(query.q);
  }
}
