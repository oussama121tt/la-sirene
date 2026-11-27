import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.validation.js';
import { ImagesService } from './images.service.js';
import { LocalStorageService } from './local-storage.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new LocalStorageService(config.get('UPLOAD_DIR', { infer: true })),
    },
    ImagesService,
  ],
  exports: [StorageService, ImagesService],
})
export class MediaModule {}
