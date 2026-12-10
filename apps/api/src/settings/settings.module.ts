import { Global, Module } from '@nestjs/common';
import { AdminHeroImagesController } from './hero-images.controller.js';
import { HeroImagesService } from './hero-images.service.js';
import {
  AdminSettingsController,
  PublicSettingsController,
} from './settings.controller.js';
import { SettingsService } from './settings.service.js';

@Global()
@Module({
  // La route des photos d'abord : « hero » n'est pas lu comme autre chose.
  controllers: [
    AdminHeroImagesController,
    PublicSettingsController,
    AdminSettingsController,
  ],
  providers: [SettingsService, HeroImagesService],
  exports: [SettingsService, HeroImagesService],
})
export class SettingsModule {}
