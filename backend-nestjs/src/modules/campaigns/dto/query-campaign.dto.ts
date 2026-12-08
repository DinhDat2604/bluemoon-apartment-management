import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { FeeType } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryCampaignDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: FeeType,
    description: 'Lọc theo loại khoản thu',
  })
  @IsOptional()
  @IsEnum(FeeType, { message: 'feeType không hợp lệ' })
  feeType?: FeeType;
}
