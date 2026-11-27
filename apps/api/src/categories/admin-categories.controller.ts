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
import { clientInfo } from '../auth/http.js';
import type { AdminRequest } from '../auth/http.js';
import {
  CreateCategoryDto,
  ReorderCategoriesDto,
  UpdateCategoryDto,
} from './categories.dto.js';
import { Actor, CategoriesService } from './categories.service.js';

// Session et CSRF sont exigés par les guards globaux.
function actor(request: AdminRequest): Actor {
  return { actorId: request.auth!.user.id, ...clientInfo(request) };
}

@Roles('ADMIN', 'CATALOG')
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list() {
    return this.categories.adminTree();
  }

  @Post()
  create(@Body() body: CreateCategoryDto, @Req() request: AdminRequest) {
    return this.categories.create(body, actor(request));
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Body() body: ReorderCategoriesDto,
    @Req() request: AdminRequest,
  ) {
    await this.categories.reorder(body.ids, actor(request));
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: UpdateCategoryDto,
    @Req() request: AdminRequest,
  ) {
    return this.categories.update(id, body, actor(request));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.categories.remove(id, actor(request));
  }
}
