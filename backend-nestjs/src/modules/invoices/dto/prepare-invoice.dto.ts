import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class PrepareInvoiceDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID phòng cần lập hóa đơn' })
  @Type(() => Number)
  @IsInt({ message: 'roomId phải là số nguyên' })
  @Min(1, { message: 'roomId phải lớn hơn hoặc bằng 1' })
  roomId: number;

  @ApiProperty({ example: 12, minimum: 1, maximum: 12, description: 'Tháng kỳ hóa đơn' })
  @Type(() => Number)
  @IsInt({ message: 'month phải là số nguyên' })
  @Min(1, { message: 'month phải từ 1 đến 12' })
  @Max(12, { message: 'month phải từ 1 đến 12' })
  month: number;

  @ApiProperty({ example: 2026, minimum: 2000, description: 'Năm kỳ hóa đơn' })
  @Type(() => Number)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  @Max(2100, { message: 'year không hợp lệ' })
  year: number;
}
