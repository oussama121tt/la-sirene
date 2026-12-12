import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { formLimit } from '../common/anti-spam.js';
import { Public } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { CreateContactDto } from './contact.dto.js';
import { ContactService } from './contact.service.js';

@Public()
@Controller('contact')
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Throttle({ default: { limit: () => formLimit(5), ttl: 60_000 } })
  @Post()
  @HttpCode(204)
  async send(@Body() dto: CreateContactDto, @Req() request: AdminRequest) {
    await this.contact.send(dto, request.ip);
  }
}
