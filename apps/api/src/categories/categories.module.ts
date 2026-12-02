import { Module } from '@nestjs/common';
import { AttributesModule } from '../attributes/attributes.module.js';
import { AdminCategoriesController } from './admin-categories.controller.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { CategoryImageService } from './category-image.service.js';

@Module({
  imports: [AttributesModule],
  controllers: [CategoriesController, AdminCategoriesController],
  providers: [CategoriesService, CategoryImageService],
})
export class CategoriesModule {}
