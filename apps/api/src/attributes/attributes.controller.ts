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
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import {
  CreateAttributeDto,
  ReorderAttributesDto,
  UpdateAttributeDto,
} from './attributes.dto.js';
import { AttributesService } from './attributes.service.js';

@Roles('ADMIN', 'CATALOG')
@Controller('admin/categories/:id/attributes')
export class AttributesController {
  constructor(
    private readonly attributes: AttributesService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  list(@Param('id') id: string) {
    return this.attributes.list(id);
  }

  @Post()
  async create(
    @Param('id') id: string,
    @Body() body: CreateAttributeDto,
    @Req() request: AdminRequest,
  ) {
    const result = await this.attributes.create(id, body, actorOf(request));
    this.cache.invalidate();
    return result;
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Param('id') id: string,
    @Body() body: ReorderAttributesDto,
    @Req() request: AdminRequest,
  ) {
    await this.attributes.reorder(id, body.ids, actorOf(request));
    this.cache.invalidate();
  }

  @Patch(':attributeId')
  async update(
    @Param('id') id: string,
    @Param('attributeId') attributeId: string,
    @Body() body: UpdateAttributeDto,
    @Req() request: AdminRequest,
  ) {
    const result = await this.attributes.update(
      id,
      attributeId,
      body,
      actorOf(request),
    );
    this.cache.invalidate();
    return result;
  }

  @Delete(':attributeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Param('attributeId') attributeId: string,
    @Req() request: AdminRequest,
  ) {
    await this.attributes.remove(id, attributeId, actorOf(request));
    this.cache.invalidate();
  }
}
