import { Module } from '@nestjs/common';
import { ProductImagesController } from './product-images.controller.js';
import { ProductImagesService } from './product-images.service.js';
import { ProductReadsService } from './product-reads.service.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  controllers: [ProductsController, ProductImagesController],
  providers: [ProductsService, ProductReadsService, ProductImagesService],
})
export class ProductsModule {}
