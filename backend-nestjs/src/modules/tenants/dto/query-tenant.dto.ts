import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

function parseOptionalBoolean(raw: unknown): boolean | undefined {
  if (raw === 'true' || raw === true) return true;
  if (raw === 'false' || raw === false) return false;
  return undefined;
}

export class QueryTenantDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID phòng',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'roomId phải là số nguyên' })
  @Min(1, { message: 'roomId phải lớn hơn hoặc bằng 1' })
  roomId?: number;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo trạng thái cư trú (true: Đang ở, false: Đã trả phòng)',
  })
  @IsOptional()
  @Transform(({ value, obj }) => {
    const raw =
      obj && typeof obj === 'object' && 'isActive' in obj
        ? (obj as Record<string, unknown>).isActive
        : value;
    return parseOptionalBoolean(raw);
  })
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo người thuê chính (true / false)',
  })
  @IsOptional()
  @Transform(({ value, obj }) => {
    const raw =
      obj && typeof obj === 'object' && 'isPrimary' in obj
        ? (obj as Record<string, unknown>).isPrimary
        : value;
    return parseOptionalBoolean(raw);
  })
  @IsBoolean({ message: 'isPrimary phải là true hoặc false' })
  isPrimary?: boolean;
}
