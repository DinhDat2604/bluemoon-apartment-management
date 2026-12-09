import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryAuditLogsDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 'COLLECT_FEE',
    description: 'Lọc theo loại hành động (COLLECT_FEE, UPDATE_BILL, ...)',
  })
  @IsOptional()
  @IsString({ message: 'action phải là chuỗi ký tự' })
  action?: string;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID người thực hiện',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'userId phải là số nguyên' })
  @Min(1, { message: 'userId phải lớn hơn hoặc bằng 1' })
  userId?: number;
}
