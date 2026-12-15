import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CsrfGuard } from './common/security/csrf.guard';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './common/prisma/prisma.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { UsersController } from './users/users.controller';
import { SellersController } from './sellers/sellers.controller';
import { CatalogController } from './catalog/catalog.controller';
import { OrdersController } from './orders/orders.controller';
import { ReviewsController, WishlistController, NotificationsController, ReturnsController, SupportController } from './extras/shop-extras.controller';
import { CouponsController, PayoutsController, WithdrawalsController, AdminAuditController } from './extras/finance-extras.controller';
import { ShipmentsController } from './extras/shipments.controller';
import { PlatformController } from './extras/platform.controller';
import { WebhooksController } from './extras/webhooks.controller';
import { PaymentsModule } from './payments/payments.module';
import { HealthController } from './health/health.controller';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';

@Module({
  imports: [PaymentsModule, ThrottlerModule.forRoot([{ ttl: 60000, limit: process.env.NODE_ENV === 'test' ? 10000 : 120 }]), PrismaModule, MailModule, AuthModule],
  controllers: [HealthController, UsersController, SellersController, CatalogController, OrdersController, ReviewsController, WishlistController, NotificationsController, ReturnsController, SupportController, CouponsController, PayoutsController, WithdrawalsController, AdminAuditController, ShipmentsController, PlatformController, WebhooksController],
  providers: [
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
