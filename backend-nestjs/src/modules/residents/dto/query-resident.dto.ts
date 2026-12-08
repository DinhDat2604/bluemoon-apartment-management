import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { ResidentStatus } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryResidentDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: ResidentStatus,
    description: 'Lọc theo trạng thái cư trú',
  })
  @IsOptional()
  @IsEnum(ResidentStatus, { message: 'status không hợp lệ' })
  status?: ResidentStatus;

  @ApiPropertyOptional({ example: 10, minimum: 1, description: 'Lọc theo tầng' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải lớn hơn hoặc bằng 1' })
  floor?: number;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID hộ gia đình',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId?: number;
}
