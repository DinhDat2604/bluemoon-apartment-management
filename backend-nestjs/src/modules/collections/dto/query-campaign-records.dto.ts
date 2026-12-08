import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaymentStatus } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryCampaignRecordsDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: PaymentStatus,
    description: 'Lọc theo trạng thái thanh toán (CHUA_DONG, DA_DONG)',
  })
  @IsOptional()
  @IsEnum(PaymentStatus, { message: 'status không hợp lệ' })
  status?: PaymentStatus;
}
