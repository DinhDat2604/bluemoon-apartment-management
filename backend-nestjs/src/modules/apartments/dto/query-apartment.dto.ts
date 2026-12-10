import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApartmentStatus } from '../../../../generated/prisma/client';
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

export class QueryApartmentDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 15,
    minimum: 1,
    maximum: 30,
    description: 'Lọc theo tầng (1-30)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải từ 1 đến 30' })
  @Max(30, { message: 'floor phải từ 1 đến 30' })
  floor?: number;

  @ApiPropertyOptional({
    enum: ApartmentStatus,
    description: 'Lọc theo trạng thái căn hộ (TRONG, CHINH_CHU, CHO_THUE)',
  })
  @IsOptional()
  @IsEnum(ApartmentStatus, {
    message: 'status phải là TRONG, CHINH_CHU hoặc CHO_THUE',
  })
  status?: ApartmentStatus;
}
