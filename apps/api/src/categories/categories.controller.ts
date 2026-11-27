import { Controller, Get, Header } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';

// Une minute de cache, puis l'ancienne réponse sert pendant le rafraîchissement.
export const PUBLIC_CACHE = 'public, max-age=60, stale-while-revalidate=300';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @Header('Cache-Control', PUBLIC_CACHE)
  list() {
    return this.categories.publicTree();
  }
}
