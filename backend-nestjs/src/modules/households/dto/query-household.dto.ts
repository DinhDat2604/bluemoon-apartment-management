import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryHouseholdDto extends PaginationDto {
  @ApiPropertyOptional({ example: 10, minimum: 1, description: 'Lọc theo tầng' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải lớn hơn hoặc bằng 1' })
  floor?: number;
}
