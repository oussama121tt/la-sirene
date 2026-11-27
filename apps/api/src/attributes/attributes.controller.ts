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
  constructor(private readonly attributes: AttributesService) {}

  @Get()
  list(@Param('id') id: string) {
    return this.attributes.list(id);
  }

  @Post()
  create(
    @Param('id') id: string,
    @Body() body: CreateAttributeDto,
    @Req() request: AdminRequest,
  ) {
    return this.attributes.create(id, body, actorOf(request));
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Param('id') id: string,
    @Body() body: ReorderAttributesDto,
    @Req() request: AdminRequest,
  ) {
    await this.attributes.reorder(id, body.ids, actorOf(request));
  }

  @Patch(':attributeId')
  update(
    @Param('id') id: string,
    @Param('attributeId') attributeId: string,
    @Body() body: UpdateAttributeDto,
    @Req() request: AdminRequest,
  ) {
    return this.attributes.update(id, attributeId, body, actorOf(request));
  }

  @Delete(':attributeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Param('attributeId') attributeId: string,
    @Req() request: AdminRequest,
  ) {
    await this.attributes.remove(id, attributeId, actorOf(request));
  }
}
