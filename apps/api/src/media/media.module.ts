import { Global, Logger, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.validation.js';
import { ImagesService } from './images.service.js';
import { LocalStorageService } from './local-storage.service.js';
import { S3StorageService } from './s3-storage.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        if (config.get('STORAGE_DRIVER', { infer: true }) === 's3') {
          return new S3StorageService({
            endpoint: config.get('S3_ENDPOINT', { infer: true })!,
            region: config.get('S3_REGION', { infer: true })!,
            bucket: config.get('S3_BUCKET', { infer: true })!,
            accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true })!,
            secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', {
              infer: true,
            })!,
            forcePathStyle: config.get('S3_FORCE_PATH_STYLE', {
              infer: true,
            }),
          });
        }
        return new LocalStorageService(config.get('UPLOAD_DIR', { infer: true })!);
      },
    },
    ImagesService,
  ],
  exports: [StorageService, ImagesService],
})
export class MediaModule implements OnModuleInit {
  private readonly logger = new Logger(MediaModule.name);
  constructor(private readonly storage: StorageService) {}

  async onModuleInit() {
    if (this.storage instanceof S3StorageService) {
      await this.storage.ensureBucket();
      this.logger.log('Compartiment S3 prêt.');
    }
  }
}
