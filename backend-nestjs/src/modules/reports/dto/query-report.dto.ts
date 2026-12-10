import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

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

export class QueryReportYearDto {
  @ApiPropertyOptional({
    example: 2026,
    minimum: 2000,
    maximum: 2100,
    description: 'Năm báo cáo (mặc định năm hiện tại)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'year phải là số nguyên' })
  @Min(2000, { message: 'year phải từ 2000 trở lên' })
  @Max(2100, { message: 'year không được vượt quá 2100' })
  year?: number;
}

export class QueryReportPeriodDto extends QueryReportYearDto {
  @ApiPropertyOptional({
    example: 12,
    minimum: 1,
    maximum: 12,
    description: 'Tháng báo cáo 1-12 (mặc định tháng hiện tại)',
  })
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt({ message: 'month phải là số nguyên' })
  @Min(1, { message: 'month phải từ 1 đến 12' })
  @Max(12, { message: 'month phải từ 1 đến 12' })
  month?: number;
}
