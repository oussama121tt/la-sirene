import { Module } from '@nestjs/common';
import { ProductImagesController } from './product-images.controller.js';
import { ProductImagesService } from './product-images.service.js';

@Module({
  controllers: [ProductImagesController],
  providers: [ProductImagesService],
})
export class ProductsModule {}
