import { Module } from '@nestjs/common';
import { ResidentPortalController } from './resident-portal.controller';
import { ResidentPortalService } from './resident-portal.service';

@Module({
  controllers: [ResidentPortalController],
  providers: [ResidentPortalService],
  exports: [ResidentPortalService],
})
export class ResidentPortalModule {}
