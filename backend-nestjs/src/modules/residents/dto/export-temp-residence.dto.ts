import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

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

export class ExportTempResidenceDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID hộ gia đình (bỏ trống để xuất toàn chung cư)',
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
    description: 'Lọc theo tầng căn hộ (1-30)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải từ 1 đến 30' })
  @Max(30, { message: 'floor phải từ 1 đến 30' })
  floor?: number;

  @ApiPropertyOptional({
    enum: ['json', 'xlsx'],
    default: 'json',
    description:
      'Định dạng trả về (json để xem trước & kiểm tra thiếu thông tin, xlsx để tải file Excel)',
  })
  @IsOptional()
  @IsIn(['json', 'xlsx'], { message: 'format phải là json hoặc xlsx' })
  format?: 'json' | 'xlsx' = 'json';
}
