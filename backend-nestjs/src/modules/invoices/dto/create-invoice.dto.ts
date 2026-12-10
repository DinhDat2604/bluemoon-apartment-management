import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, Max, Min } from 'class-validator';

export class CreateInvoiceDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID căn hộ' })
  @Type(() => Number)
  @IsInt({ message: 'apartmentId phải là số nguyên' })
  @Min(1, { message: 'apartmentId phải lớn hơn hoặc bằng 1' })
  apartmentId: number;

  @ApiProperty({ example: 12, minimum: 1, maximum: 12, description: 'Tháng (1-12)' })
  @Type(() => Number)
  @IsInt({ message: 'month phải là số nguyên' })
  @Min(1, { message: 'month phải từ 1 đến 12' })
  @Max(12, { message: 'month phải từ 1 đến 12' })
  month: number;

  @ApiProperty({ example: 2026, minimum: 2000, description: 'Năm' })
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  @Max(2100, { message: 'year không hợp lệ' })
  year: number;

  @ApiProperty({ example: 185, minimum: 0, description: 'Chỉ số điện cũ' })
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số điện cũ phải là số nguyên' })
  @Min(0, { message: 'Chỉ số điện cũ phải >= 0' })
  electricOld: number;

  @ApiProperty({ example: 277, minimum: 0, description: 'Chỉ số điện mới' })
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số điện mới phải là số nguyên' })
  @Min(0, { message: 'Chỉ số điện mới phải >= 0' })
  electricNew: number;

  @ApiProperty({ example: 28, minimum: 0, description: 'Chỉ số nước cũ' })
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số nước cũ phải là số nguyên' })
  @Min(0, { message: 'Chỉ số nước cũ phải >= 0' })
  waterOld: number;

  @ApiProperty({ example: 37, minimum: 0, description: 'Chỉ số nước mới' })
  @Type(() => Number)
  @IsInt({ message: 'Chỉ số nước mới phải là số nguyên' })
  @Min(0, { message: 'Chỉ số nước mới phải >= 0' })
  waterNew: number;

  @ApiProperty({ example: '2026-12-20', description: 'Hạn thanh toán (ISO date)' })
  @IsDateString({}, { message: 'dueDate phải là định dạng ngày hợp lệ (YYYY-MM-DD)' })
  dueDate: string;
}
