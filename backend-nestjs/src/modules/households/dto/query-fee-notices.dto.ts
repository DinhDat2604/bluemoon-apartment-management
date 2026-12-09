import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class QueryFeeNoticesDto {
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

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID đợt thu',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'campaignId phải là số nguyên' })
  @Min(1, { message: 'campaignId phải lớn hơn hoặc bằng 1' })
  campaignId?: number;

  @ApiPropertyOptional({
    example: 12,
    minimum: 1,
    maximum: 12,
    description: 'Lọc theo tháng của đợt thu (1 - 12)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'month phải là số nguyên' })
  @Min(1, { message: 'month từ 1 đến 12' })
  @Max(12, { message: 'month từ 1 đến 12' })
  month?: number;

  @ApiPropertyOptional({
    example: 2026,
    minimum: 2000,
    description: 'Lọc theo năm của đợt thu',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  year?: number;
}
