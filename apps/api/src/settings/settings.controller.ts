import {
  Body,
  Controller,
  Get,
  Header,
  Put,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { Public, Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { PUBLIC_CACHE } from '../categories/categories.controller.js';
import { actorOf } from '../common/audit.js';
import { PublicCacheInterceptor } from '../public-catalog/public-cache.interceptor.js';
import { UpdateSettingsDto } from './settings.dto.js';
import { SettingsService } from './settings.service.js';

/** Ce que la boutique affiche : numéro, textes, frais de livraison. */
@Public()
@UseInterceptors(PublicCacheInterceptor)
@Controller('settings')
export class PublicSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Header('Cache-Control', PUBLIC_CACHE)
  get() {
    return this.settings.publicGet();
  }
}

/** Réservé à l'administrateur : l'équipe ne modifie pas les réglages. */
@Roles('ADMIN')
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  get() {
    return this.settings.adminGet();
  }

  @Put()
  async update(@Body() dto: UpdateSettingsDto, @Req() request: AdminRequest) {
    const saved = await this.settings.update(dto, actorOf(request));
    // La boutique relit les réglages tout de suite.
    this.cache.invalidate('settings');
    return saved;
  }
}
