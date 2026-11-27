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
import { MAX_FILES, readImages } from '../media/read-uploads.js';
import type { UploadRequest } from '../media/read-uploads.js';
import { UploadThrottle } from '../media/upload-throttle.js';
import { ImageAltDto, ReorderImagesDto } from './product-images.dto.js';
import { ProductImagesService } from './product-images.service.js';

@Roles('ADMIN', 'CATALOG')
@Controller('admin/products/:id/images')
export class ProductImagesController {
  constructor(private readonly images: ProductImagesService) {}

  @Get()
  list(@Param('id') id: string) {
    return this.images.list(id);
  }

  @Post()
  @UploadThrottle()
  async add(
    @Param('id') id: string,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const files = await readImages(request, MAX_FILES);
    return this.images.add(id, files, actorOf(request));
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Param('id') id: string,
    @Body() body: ReorderImagesDto,
    @Req() request: AdminRequest,
  ) {
    await this.images.reorder(id, body.ids, actorOf(request));
  }

  @Patch(':imageId')
  setAlt(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Body() body: ImageAltDto,
    @Req() request: AdminRequest,
  ) {
    return this.images.setAlt(id, imageId, body.alt, actorOf(request));
  }

  @Delete(':imageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Req() request: AdminRequest,
  ) {
    await this.images.remove(id, imageId, actorOf(request));
  }
}
