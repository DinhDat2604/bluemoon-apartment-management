import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { CollectionsModule } from './modules/collections/collections.module';
import { StatisticsModule } from './modules/statistics/statistics.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { HouseholdsModule } from './modules/households/households.module';
import { ResidentsModule } from './modules/residents/residents.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    HouseholdsModule,
    ResidentsModule,
    CampaignsModule,
    CollectionsModule,
    StatisticsModule,
    VehiclesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
