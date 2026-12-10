import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateInvoiceDto {
  @ApiPropertyOptional({ example: 185, minimum: 0, description: 'Chỉ số điện cũ' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số điện cũ phải là số nguyên' })
  @Min(0, { message: 'Chỉ số điện cũ phải >= 0' })
  electricOld?: number;

  @ApiPropertyOptional({ example: 277, minimum: 0, description: 'Chỉ số điện mới' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số điện mới phải là số nguyên' })
  @Min(0, { message: 'Chỉ số điện mới phải >= 0' })
  electricNew?: number;

  @ApiPropertyOptional({ example: 28, minimum: 0, description: 'Chỉ số nước cũ' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số nước cũ phải là số nguyên' })
  @Min(0, { message: 'Chỉ số nước cũ phải >= 0' })
  waterOld?: number;

  @ApiPropertyOptional({ example: 37, minimum: 0, description: 'Chỉ số nước mới' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số nước mới phải là số nguyên' })
  @Min(0, { message: 'Chỉ số nước mới phải >= 0' })
  waterNew?: number;

  @ApiPropertyOptional({ example: '2026-12-20', description: 'Hạn thanh toán mới' })
  @IsOptional()
  @IsDateString({}, { message: 'dueDate phải là định dạng ngày hợp lệ (YYYY-MM-DD)' })
  dueDate?: string;
}
