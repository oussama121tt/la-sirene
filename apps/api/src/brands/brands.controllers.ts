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
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { PUBLIC_CACHE } from '../categories/categories.controller.js';
import { Public } from '../auth/decorators.js';
import { PublicCacheInterceptor } from '../public-catalog/public-cache.interceptor.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { actorOf } from '../common/audit.js';
import { readImages } from '../media/read-uploads.js';
import type { UploadRequest } from '../media/read-uploads.js';
import { UploadThrottle } from '../common/throttle.js';
import {
  CreateBrandDto,
  ReorderBrandsDto,
  UpdateBrandDto,
} from './brands.dto.js';
import { BrandsService } from './brands.service.js';

@Controller('brands')
@Public()
@UseInterceptors(PublicCacheInterceptor)
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @Header('Cache-Control', PUBLIC_CACHE)
  list() {
    return this.brands.publicList();
  }
}

// Session et CSRF sont exigés par les guards globaux.
@Roles('ADMIN', 'CATALOG')
@Controller('admin/brands')
export class AdminBrandsController {
  constructor(
    private readonly brands: BrandsService,
    private readonly cache: CacheInvalidationService,
  ) {}

  // Lecture pour tous les rôles (filtres des listes) ; écritures inchangées.
  @Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
  @Get()
  list() {
    return this.brands.adminList();
  }

  @Post()
  async create(@Body() body: CreateBrandDto, @Req() request: AdminRequest) {
    const result = await this.brands.create(body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(@Body() body: ReorderBrandsDto, @Req() request: AdminRequest) {
    await this.brands.reorder(body.ids, actorOf(request));
    this.cache.invalidate();
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateBrandDto,
    @Req() request: AdminRequest,
  ) {
    const result = await this.brands.update(id, body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.brands.remove(id, actorOf(request));
    this.cache.invalidate();
  }

  @Put(':id/logo')
  @UploadThrottle()
  async setLogo(
    @Param('id') id: string,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const [image] = await readImages(request, 1);
    const result = await this.brands.setLogo(id, image, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id/logo')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeLogo(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.brands.removeLogo(id, actorOf(request));
    this.cache.invalidate();
  }
}
