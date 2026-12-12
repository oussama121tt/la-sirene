import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module.js';
import { LegalController } from './legal.controller.js';
import { LegalService } from './legal.service.js';

@Module({
  imports: [SettingsModule],
  controllers: [LegalController],
  providers: [LegalService],
})
export class LegalModule {}
