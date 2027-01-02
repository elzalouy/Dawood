import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtAuthGuard } from './common/jwt-auth.guard';
import { AuthorizationGuard } from './common/authorization.guard';
import { PermissionResolverService } from './modules/identity/application/permission-resolver.service';
import { ListPageInterceptor } from './common/list-page.interceptor';
import { PrismaModule } from './prisma/prisma.module';
import { IdentityModule } from './modules/identity/identity.module';
import { CustomersModule } from './modules/customers/customers.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { SiteInspectionsModule } from './modules/site-inspections/site-inspections.module';
import { DesignModule } from './modules/design/design.module';
import { SalesModule } from './modules/sales/sales.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { WorkforceModule } from './modules/workforce/workforce.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { QualityModule } from './modules/quality/quality.module';
import { FinanceModule } from './modules/finance/finance.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { HealthModule } from './modules/health/health.module';
import { PortalModule } from './modules/portal/portal.module';
import { OutboxModule } from './shared/outbox.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    PrismaModule,
    OutboxModule,
    HealthModule,
    IdentityModule,
    CustomersModule,
    PropertiesModule,
    SiteInspectionsModule,
    DesignModule,
    SalesModule,
    ContractsModule,
    ProjectsModule,
    WorkforceModule,
    ProcurementModule,
    QualityModule,
    FinanceModule,
    DocumentsModule,
    NotificationsModule,
    ReportingModule,
    PortalModule,
  ],
  providers: [
    PermissionResolverService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
    { provide: APP_INTERCEPTOR, useClass: ListPageInterceptor },
  ],
})
export class AppModule {}
