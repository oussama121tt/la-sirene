import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { actorOf } from '../common/audit.js';
import { UploadThrottle } from '../common/throttle.js';
import { readImages, type UploadRequest } from '../media/read-uploads.js';
import { HeroImagesService, type HeroSlot } from './hero-images.service.js';

/** « 1 », « 2 » ou « 3 », rien d'autre. */
function slotOf(value: string): HeroSlot {
  if (!/^[1-3]$/.test(value)) {
    throw new BadRequestException('Emplacement invalide : 1, 2 ou 3.');
  }
  return Number(value) as HeroSlot;
}

/** Photos de la bannière de l'accueil : réservées à l'administrateur. */
@Roles('ADMIN')
@Controller('admin/settings/hero')
export class AdminHeroImagesController {
  constructor(
    private readonly hero: HeroImagesService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  list() {
    return this.hero.adminList();
  }

  @Put(':slot')
  @UploadThrottle()
  async set(
    @Param('slot') slot: string,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const position = slotOf(slot);
    const [image] = await readImages(request, 1);
    const result = await this.hero.set(position, image, actorOf(request));
    // L'accueil de la boutique se relit tout de suite.
    this.cache.invalidate();
    return result;
  }

  @Delete(':slot')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('slot') slot: string, @Req() request: AdminRequest) {
    await this.hero.remove(slotOf(slot), actorOf(request));
    this.cache.invalidate();
  }
}
