import { Controller, Get, Param } from '@nestjs/common';
import { IsIn } from 'class-validator';
import { Public } from '../auth/decorators.js';
import { LEGAL_PAGES, LegalService, type LegalSlug } from './legal.service.js';

class LegalParam {
  @IsIn(LEGAL_PAGES, { message: 'Page inconnue.' })
  page!: LegalSlug;
}

/** Pages légales de la boutique (lecture publique). */
@Public()
@Controller('legal')
export class LegalController {
  constructor(private readonly legal: LegalService) {}

  @Get(':page')
  page(@Param() { page }: LegalParam) {
    return this.legal.page(page);
  }
}
