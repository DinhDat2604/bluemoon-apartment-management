import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApartmentStatus } from '../../../../generated/prisma/client';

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

export class QueryApartmentVisualMapDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    maximum: 30,
    description: 'Tầng bắt đầu (1-30)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'floorFrom phải là số nguyên' })
  @Min(1, { message: 'floorFrom phải từ 1 đến 30' })
  @Max(30, { message: 'floorFrom phải từ 1 đến 30' })
  floorFrom?: number;

  @ApiPropertyOptional({
    example: 30,
    minimum: 1,
    maximum: 30,
    description: 'Tầng kết thúc (1-30)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'floorTo phải là số nguyên' })
  @Min(1, { message: 'floorTo phải từ 1 đến 30' })
  @Max(30, { message: 'floorTo phải từ 1 đến 30' })
  floorTo?: number;

  @ApiPropertyOptional({
    enum: ApartmentStatus,
    description: 'Lọc theo trạng thái căn hộ (TRONG, CHINH_CHU, CHO_THUE)',
  })
  @IsOptional()
  @IsEnum(ApartmentStatus, {
    message: 'status phải là TRONG, CHINH_CHU hoặc CHO_THUE',
  })
  status?: ApartmentStatus;

  @ApiPropertyOptional({
    example: 'P15',
    description: 'Tìm kiếm theo mã căn hộ, mã hộ, tên chủ hộ hoặc SĐT',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'keyword phải là chuỗi ký tự' })
  keyword?: string;
}
