import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { InvoiceStatus } from '../../../../generated/prisma/client';

export class QueryMyInvoicesDto {
  @ApiPropertyOptional({ example: 2026, description: 'Lọc theo năm' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  @Max(2100, { message: 'year không hợp lệ' })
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
}
