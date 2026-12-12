import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { Public, Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { actorOf } from '../common/audit.js';
import { UploadThrottle } from '../common/throttle.js';
import { readImages } from '../media/read-uploads.js';
import type { UploadRequest } from '../media/read-uploads.js';
import { PUBLIC_CACHE } from '../categories/categories.controller.js';
import { PublicCacheInterceptor } from '../public-catalog/public-cache.interceptor.js';
import { PublicSlugParam } from '../public-catalog/public-catalog.dto.js';
import {
  CreateUniverseDto,
  ReorderUniversesDto,
  UpdateUniverseDto,
} from './universes.dto.js';
import { UniversesService } from './universes.service.js';

@Controller('universes')
@Public()
@UseInterceptors(PublicCacheInterceptor)
export class PublicUniversesController {
  constructor(private readonly universes: UniversesService) {}

  @Get()
  @Header('Cache-Control', PUBLIC_CACHE)
  list() {
    return this.universes.publicList();
  }

  @Get(':slug')
  @Header('Cache-Control', PUBLIC_CACHE)
  one(@Param() { slug }: PublicSlugParam) {
    return this.universes.publicOne(slug);
  }
}

@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/universes')
export class AdminUniversesController {
  constructor(
    private readonly universes: UniversesService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  list() {
    return this.universes.adminList();
  }

  @Post()
  async create(@Body() body: CreateUniverseDto, @Req() request: AdminRequest) {
    const result = await this.universes.create(body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Body() body: ReorderUniversesDto,
    @Req() request: AdminRequest,
  ) {
    await this.universes.reorder(body.ids, actorOf(request));
    this.cache.invalidate();
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateUniverseDto,
    @Req() request: AdminRequest,
  ) {
    const result = await this.universes.update(id, body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.universes.remove(id, actorOf(request));
    this.cache.invalidate();
  }

  @Put(':id/image')
  @UploadThrottle()
  async setImage(
    @Param('id') id: string,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const [image] = await readImages(request, 1);
    const result = await this.universes.setImage(id, image, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id/image')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeImage(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.universes.removeImage(id, actorOf(request));
    this.cache.invalidate();
  }
}
