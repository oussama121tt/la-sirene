import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module.js';
import { UniversesModule } from '../universes/universes.module.js';
import { PublicCatalogController } from './public-catalog.controller.js';
import { PublicCatalogService } from './public-catalog.service.js';
import { PublicCacheInterceptor } from './public-cache.interceptor.js';

@Module({
  imports: [SettingsModule, UniversesModule],
  controllers: [PublicCatalogController],
  providers: [PublicCatalogService, PublicCacheInterceptor],
})
export class PublicCatalogModule {}
