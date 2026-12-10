import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { HouseholdType } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

function toOptionalInt({ value, obj, key }: TransformFnParams): unknown {
  const raw =
    obj && typeof obj === 'object' && key in obj
      ? (obj as Record<string, unknown>)[key]
      : value;
  if (raw === '' || raw === null || raw === undefined) {
    return undefined;
  }
  return Number(raw);
}

function toOptionalBoolean({ value, obj, key }: TransformFnParams): unknown {
  const raw =
    obj && typeof obj === 'object' && key in obj
      ? (obj as Record<string, unknown>)[key]
      : value;
  if (raw === 'true' || raw === true) return true;
  if (raw === 'false' || raw === false) return false;
  return undefined;
}

export class QueryHouseholdDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: HouseholdType,
    description: 'Lọc theo hình thức hộ (CHINH_CHU hoặc THUE_NHA)',
  })
  @IsOptional()
  @IsEnum(HouseholdType, {
    message: 'type phải là CHINH_CHU hoặc THUE_NHA',
  })
  type?: HouseholdType;

  @ApiPropertyOptional({
    example: 15,
    minimum: 1,
    maximum: 30,
    description: 'Lọc theo tầng của căn hộ (1-30)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải từ 1 đến 30' })
  @Max(30, { message: 'floor phải từ 1 đến 30' })
  floor?: number;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo trạng thái đang cư trú (true / false)',
  })
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;
}
