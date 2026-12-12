import { Module } from '@nestjs/common';
import { BestsellersService } from './bestsellers.service.js';

@Module({ providers: [BestsellersService], exports: [BestsellersService] })
export class BestsellersModule {}
