import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, Min } from 'class-validator';

export class PayBatchItemDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID phiếu thu' })
  @Type(() => Number)
  @IsInt({ message: 'recordId phải là số nguyên' })
  @Min(1, { message: 'recordId phải lớn hơn hoặc bằng 1' })
  recordId: number;

  @ApiProperty({
    example: 560000,
    minimum: 1,
    description: 'Số tiền đóng cho phiếu thu này (VNĐ)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'amountPaid phải là số' })
  @Min(1, { message: 'amountPaid phải lớn hơn hoặc bằng 1' })
  amountPaid: number;
}
