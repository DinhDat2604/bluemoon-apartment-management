import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ApartmentsModule } from './modules/apartments/apartments.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { AuthModule } from './modules/auth/auth.module';
import { ContributionsModule } from './modules/contributions/contributions.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { FeeConfigsModule } from './modules/fee-configs/fee-configs.module';
import { HouseholdsModule } from './modules/households/households.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ResidentsModule } from './modules/residents/residents.module';
import { StatisticsModule } from './modules/statistics/statistics.module';
import { ResidentPortalModule } from './modules/resident-portal/resident-portal.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuditLogsModule,
    AuthModule,
    UsersModule,
    ApartmentsModule,
    HouseholdsModule,
    ResidentsModule,
    FeeConfigsModule,
    InvoicesModule,
    ContributionsModule,
    ResidentPortalModule,
    StatisticsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
