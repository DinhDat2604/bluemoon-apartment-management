import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ResidenceType } from '../../../../generated/prisma/client';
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

function toOptionalBoolean(
  { value, obj, key }: TransformFnParams,
): boolean | undefined {
  const raw =
    obj && typeof obj === 'object' && key in obj
      ? (obj as Record<string, unknown>)[key]
      : value;
  if (raw === 'true' || raw === true) return true;
  if (raw === 'false' || raw === false) return false;
  return undefined;
}

export class QueryResidentDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID hộ gia đình',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId?: number;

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
    enum: ResidenceType,
    description: 'Lọc theo hình thức cư trú (THUONG_TRU hoặc TAM_TRU)',
  })
  @IsOptional()
  @IsEnum(ResidenceType, {
    message: 'residenceType phải là THUONG_TRU hoặc TAM_TRU',
  })
  residenceType?: ResidenceType;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo Chủ hộ (true / false)',
  })
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean({ message: 'isHead phải là true hoặc false' })
  isHead?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo trạng thái đang cư trú (true / false)',
  })
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;
}
