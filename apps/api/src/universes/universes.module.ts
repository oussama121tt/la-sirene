import { Module } from '@nestjs/common';
import {
  AdminUniversesController,
  PublicUniversesController,
} from './universes.controller.js';
import { UniversesService } from './universes.service.js';

@Module({
  controllers: [PublicUniversesController, AdminUniversesController],
  providers: [UniversesService],
  exports: [UniversesService],
})
export class UniversesModule {}
