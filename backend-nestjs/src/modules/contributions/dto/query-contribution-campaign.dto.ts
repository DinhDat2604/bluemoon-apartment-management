import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { CampaignStatus } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryContributionCampaignDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: CampaignStatus,
    description: 'Lọc theo trạng thái đợt vận động (DANG_MO hoặc DA_DONG)',
  })
  @IsOptional()
  @IsEnum(CampaignStatus, {
    message: 'status phải là DANG_MO hoặc DA_DONG',
  })
  status?: CampaignStatus;
}
