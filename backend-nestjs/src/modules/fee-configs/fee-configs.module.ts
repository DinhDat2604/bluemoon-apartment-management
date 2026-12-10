import { Module } from '@nestjs/common';
import { FeeConfigsController } from './fee-configs.controller';
import { FeeConfigsService } from './fee-configs.service';

@Module({
  controllers: [FeeConfigsController],
  providers: [FeeConfigsService],
  exports: [FeeConfigsService],
})
export class FeeConfigsModule {}
