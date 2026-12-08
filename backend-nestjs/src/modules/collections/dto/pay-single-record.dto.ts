import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, Min } from 'class-validator';

export class PaySingleRecordDto {
  @ApiProperty({
    example: 560000,
    minimum: 1,
    description: 'Số tiền thực thu (VNĐ)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'amountPaid phải là số' })
  @Min(1, { message: 'amountPaid phải lớn hơn hoặc bằng 1' })
  amountPaid: number;
}
