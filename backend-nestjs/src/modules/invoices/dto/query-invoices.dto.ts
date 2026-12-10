import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { InvoiceStatus } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryInvoicesDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 12,
    minimum: 1,
    maximum: 12,
    description: 'Lọc theo tháng (1-12)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'month phải là số nguyên' })
  @Min(1, { message: 'month phải từ 1 đến 12' })
  @Max(12, { message: 'month phải từ 1 đến 12' })
  month?: number;

  @ApiPropertyOptional({
    example: 2026,
    minimum: 2000,
    description: 'Lọc theo năm',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  year?: number;

  @ApiPropertyOptional({
    enum: InvoiceStatus,
    description: 'Lọc theo trạng thái thanh toán',
  })
  @IsOptional()
  @IsEnum(InvoiceStatus, {
    message: 'status phải là CHUA_THANH_TOAN hoặc DA_THANH_TOAN',
  })
  status?: InvoiceStatus;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID căn hộ',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'apartmentId phải là số nguyên' })
  @Min(1, { message: 'apartmentId phải lớn hơn hoặc bằng 1' })
  apartmentId?: number;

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
