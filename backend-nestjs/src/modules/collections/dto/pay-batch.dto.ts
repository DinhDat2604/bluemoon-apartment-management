import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { PayBatchItemDto } from './pay-batch-item.dto';

export class PayBatchDto {
  @ApiProperty({
    type: [PayBatchItemDto],
    description: 'Danh sách các khoản thu gộp của cùng một hộ gia đình',
  })
  @IsArray({ message: 'items phải là một mảng' })
  @ArrayMinSize(1, { message: 'Phải có ít nhất 1 khoản thu trong items' })
  @ValidateNested({ each: true })
  @Type(() => PayBatchItemDto)
  items: PayBatchItemDto[];
}
