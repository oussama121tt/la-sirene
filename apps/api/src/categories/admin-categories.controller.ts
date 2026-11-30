import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { readImages } from '../media/read-uploads.js';
import type { UploadRequest } from '../media/read-uploads.js';
import { UploadThrottle } from '../common/throttle.js';
import {
  CreateCategoryDto,
  ReorderCategoriesDto,
  UpdateCategoryDto,
} from './categories.dto.js';
import { CategoriesService } from './categories.service.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { CategoryImageService } from './category-image.service.js';

// Session et CSRF sont exigés par les guards globaux.

@Roles('ADMIN', 'CATALOG')
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(
    private readonly categories: CategoriesService,
    private readonly images: CategoryImageService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Put(':id/image')
  @UploadThrottle()
  async setImage(
    @Param('id') id: string,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const [image] = await readImages(request, 1);
    const result = await this.images.set(id, image, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id/image')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeImage(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.images.remove(id, actorOf(request));
    this.cache.invalidate();
  }

  // Lecture pour tous les rôles (filtres des listes) ; écritures inchangées.
  @Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
  @Get()
  list() {
    return this.categories.adminTree();
  }

  @Post()
  async create(@Body() body: CreateCategoryDto, @Req() request: AdminRequest) {
    const result = await this.categories.create(body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Body() body: ReorderCategoriesDto,
    @Req() request: AdminRequest,
  ) {
    await this.categories.reorder(body.ids, actorOf(request));
    this.cache.invalidate();
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateCategoryDto,
    @Req() request: AdminRequest,
  ) {
    const result = await this.categories.update(id, body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.categories.remove(id, actorOf(request));
    this.cache.invalidate();
  }
}
