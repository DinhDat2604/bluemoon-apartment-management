import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export class PaginationDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, description: 'Số trang' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page phải lớn hơn hoặc bằng 1' })
  page: number = 1;

  @ApiPropertyOptional({
    default: 10,
    minimum: 1,
    maximum: 100,
    description: 'Số bản ghi mỗi trang',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1, { message: 'limit phải lớn hơn hoặc bằng 1' })
  @Max(100, { message: 'limit tối đa là 100' })
  limit: number = 10;

  @ApiPropertyOptional({ description: 'Từ khóa tìm kiếm' })
  @IsOptional()
  @IsString({ message: 'keyword phải là chuỗi ký tự' })
  keyword?: string;

  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}

export function getPaginationSkip(page = 1, limit = 10): number {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  return (safePage - 1) * safeLimit;
}

export function createPaginatedResponse<T>(
  items: T[],
  total: number,
  pagination: Pick<PaginationDto, 'page' | 'limit'>,
): PaginatedResult<T> {
  const page = pagination.page ?? 1;
  const limit = pagination.limit ?? 10;
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;

  return {
    items,
    meta: {
      total,
      page,
      limit,
      totalPages,
    },
  };
}
