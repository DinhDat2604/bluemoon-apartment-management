import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateAmountDueDto {
  @ApiProperty({
    example: 350000,
    minimum: 0,
    description: 'Số tiền phải đóng mới (VNĐ)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'amountDue phải là số' })
  @Min(0, { message: 'amountDue phải lớn hơn hoặc bằng 0' })
  amountDue: number;

  @ApiPropertyOptional({
    example: 'Chỉ số điện T12: 210 kWh',
    description: 'Diễn giải chi tiết khoản thu',
  })
  @IsOptional()
  @IsString({ message: 'note phải là chuỗi ký tự' })
  note?: string;
}
