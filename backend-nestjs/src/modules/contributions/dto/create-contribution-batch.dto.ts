import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { CreateContributionRecordDto } from './create-contribution-record.dto';

export class CreateContributionBatchDto {
  @ApiProperty({
    type: [CreateContributionRecordDto],
    description: 'Danh sách các lượt đóng góp cần thêm nhanh',
  })
  @IsArray({ message: 'items phải là một mảng' })
  @ArrayMinSize(1, { message: 'Vui lòng nhập ít nhất 1 lượt đóng góp' })
  @ValidateNested({ each: true })
  @Type(() => CreateContributionRecordDto)
  items: CreateContributionRecordDto[];
}
