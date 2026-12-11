import { Module } from '@nestjs/common';
import { AssociationsService } from './associations.service.js';

@Module({ providers: [AssociationsService], exports: [AssociationsService] })
export class AssociationsModule {}
