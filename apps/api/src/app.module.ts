import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccountModule } from './account/account.module.js';
import { AdminAuthGuard } from './auth/admin-auth.guard.js';
import { AttributesModule } from './attributes/attributes.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BrandsModule } from './brands/brands.module.js';
import { CartModule } from './cart/cart.module.js';
import { CsrfGuard } from './auth/csrf.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { CategoriesModule } from './categories/categories.module.js';
import { CouponsModule } from './coupons/coupons.module.js';
import { CacheInvalidationModule } from './cache-invalidation/cache-invalidation.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { IpThrottleGuard, UserThrottleGuard } from './common/throttle.js';
import { Env, validateEnv } from './config/env.validation.js';
import { EmailModule } from './email/email.module.js';
import { ExcelModule } from './excel/excel.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { HealthModule } from './health/health.module.js';
import { AppLoggingModule } from './logging/logging.module.js';
import { MediaModule } from './media/media.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.module.js';
import { ContactModule } from './contact/contact.module.js';
import { UniversesModule } from './universes/universes.module.js';
import { LegalModule } from './legal/legal.module.js';
import { PublicCatalogModule } from './public-catalog/public-catalog.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { StatsModule } from './stats/stats.module.js';
import { StockModule } from './stock/stock.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { SearchModule } from './search/search.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // Les tests ne lisent jamais le .env de développement.
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    AppLoggingModule,
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const valkeyUrl = config.get('VALKEY_URL', { infer: true });
        return {
          throttlers: [
            {
              limit: config.get('THROTTLE_LIMIT', { infer: true }),
              ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
            },
          ],
          // Sans Valkey : stockage en mémoire, par instance seulement (voir
          // README — à n'utiliser qu'avec une seule instance de l'API).
          storage: valkeyUrl
            ? new ThrottlerStorageRedisService(valkeyUrl)
            : undefined,
        };
      },
    }),
    PrismaModule,
    CacheInvalidationModule,
    JobsModule,
    EmailModule,
    HealthModule,
    AuthModule,
    CategoriesModule,
    MediaModule,
    ProductsModule,
    PublicCatalogModule,
    BrandsModule,
    AttributesModule,
    StockModule,
    ExcelModule,
    SearchModule,
    SettingsModule,
    LegalModule,
    UniversesModule,
    ContactModule,
    CartModule,
    OrdersModule,
    AccountModule,
    CouponsModule,
    ReviewsModule,
    StatsModule,
  ],
  providers: [
    // L'ordre compte : débit par IP, CSRF, authentification, débit par
    // utilisateur, puis rôles.
    { provide: APP_GUARD, useClass: IpThrottleGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: AdminAuthGuard },
    { provide: APP_GUARD, useClass: UserThrottleGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
