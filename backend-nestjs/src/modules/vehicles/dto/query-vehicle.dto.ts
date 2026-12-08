import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { VehicleType } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryVehicleDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: VehicleType,
    description: 'Lọc theo loại phương tiện',
  })
  @IsOptional()
  @IsEnum(VehicleType, { message: 'vehicleType phải là XE_MAY hoặc O_TO' })
  vehicleType?: VehicleType;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Lọc theo ID hộ gia đình',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId?: number;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo trạng thái hoạt động (true / false)',
  })
  @IsOptional()
  @Transform(({ value, obj }) => {
    const raw =
      obj && typeof obj === 'object' && 'isActive' in obj
        ? (obj as Record<string, unknown>).isActive
        : value;
    return raw === 'true' || raw === true
      ? true
      : raw === 'false' || raw === false
        ? false
        : undefined;
  })
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;
}
