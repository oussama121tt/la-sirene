import { Module } from '@nestjs/common';
import { SearchIndexService } from './search-index.service.js';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';

@Module({
  controllers: [SearchController],
  providers: [SearchIndexService, SearchService],
  exports: [SearchIndexService],
})
export class SearchModule {}
