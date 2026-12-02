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
  Query,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { UploadThrottle } from '../common/throttle.js';
import { ReconcileAlertsInterceptor } from '../stock/stock-alerts.service.js';
import { ProductReadsService } from './product-reads.service.js';
import {
  AddVariantDto,
  CreateProductDto,
  FamilyPreviewDto,
  ListProductsDto,
  ReorderVariantsDto,
  StatusDto,
  UpdateProductDto,
  UpdateVariantDto,
  VersionDto,
} from './products.dto.js';
import { Author, ProductsService } from './products.service.js';

const author = (request: AdminRequest): Author => ({
  actor: actorOf(request),
  role: request.auth!.user.role,
});

/** Lecture pour tous les rôles ; écriture : ADMIN et CATALOG. */
const Writers = () => Roles('ADMIN', 'CATALOG');

@Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
@UseInterceptors(ReconcileAlertsInterceptor)
@Controller('admin/products')
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly reads: ProductReadsService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  list(@Query() query: ListProductsDto) {
    return this.reads.list(query);
  }

  @Get(':id')
  detail(@Param('id') id: string, @Req() request: AdminRequest) {
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Post()
  @Writers()
  async create(@Body() body: CreateProductDto, @Req() request: AdminRequest) {
    const id = await this.products.create(body, author(request));
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Patch(':id')
  @Writers()
  async update(
    @Param('id') id: string,
    @Body() body: UpdateProductDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.update(id, body, author(request));
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Post(':id/family-preview')
  @Writers()
  @HttpCode(HttpStatus.OK)
  familyPreview(@Param('id') id: string, @Body() body: FamilyPreviewDto) {
    return this.products.familyPreview(id, body);
  }

  @Delete(':id')
  @Writers()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Query() query: VersionDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.remove(id, query.updatedAt, author(request));
    this.cache.invalidate();
  }

  @Post(':id/duplicate')
  @Writers()
  // Recopie les fichiers des photos : même limite que les envois.
  @UploadThrottle()
  async duplicate(@Param('id') id: string, @Req() request: AdminRequest) {
    const copy = await this.products.duplicate(id, author(request));
    this.cache.invalidate();
    return this.reads.detail(copy, request.auth!.user.role);
  }

  @Patch(':id/status')
  @Writers()
  async status(
    @Param('id') id: string,
    @Body() body: StatusDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.setStatus(
      id,
      body.status,
      body.updatedAt,
      author(request),
    );
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Post(':id/variants')
  @Writers()
  async addVariant(
    @Param('id') id: string,
    @Body() body: AddVariantDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.addVariant(id, body, author(request));
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Patch(':id/variants/reorder')
  @Writers()
  async reorder(
    @Param('id') id: string,
    @Body() body: ReorderVariantsDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.reorderVariants(
      id,
      body.ids,
      body.updatedAt,
      author(request),
    );
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Patch(':id/variants/:variantId')
  @Writers()
  async updateVariant(
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Body() body: UpdateVariantDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.updateVariant(id, variantId, body, author(request));
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }

  @Delete(':id/variants/:variantId')
  @Writers()
  async removeVariant(
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Query() query: VersionDto,
    @Req() request: AdminRequest,
  ) {
    await this.products.removeVariant(
      id,
      variantId,
      query.updatedAt,
      author(request),
    );
    this.cache.invalidate();
    return this.reads.detail(id, request.auth!.user.role);
  }
}
