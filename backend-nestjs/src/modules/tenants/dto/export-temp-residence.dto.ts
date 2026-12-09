import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class ExportTempResidenceDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID phòng cụ thể (bỏ trống để lấy toàn bộ phòng)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'roomId phải là số nguyên' })
  @Min(1, { message: 'roomId phải lớn hơn hoặc bằng 1' })
  roomId?: number;

  @ApiPropertyOptional({
    enum: ['json', 'xlsx'],
    default: 'json',
    description: 'Định dạng trả về (json để xem trước & kiểm tra, xlsx để xuất file Excel)',
  })
  @IsOptional()
  @IsIn(['json', 'xlsx'], { message: 'format phải là json hoặc xlsx' })
  format?: 'json' | 'xlsx' = 'json';
}
