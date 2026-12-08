import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { VehicleType } from '../../../../generated/prisma/client';

export class CreateVehicleDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID hộ gia đình' })
  @Type(() => Number)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId: number;

  @ApiProperty({
    enum: VehicleType,
    example: VehicleType.XE_MAY,
    description: 'Loại phương tiện (XE_MAY | O_TO)',
  })
  @IsEnum(VehicleType, { message: 'vehicleType phải là XE_MAY hoặc O_TO' })
  vehicleType: VehicleType;

  @ApiProperty({
    example: '29E1-123.45',
    description: 'Biển số xe (tự động chuẩn hóa viết hoa)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'licensePlate phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'licensePlate không được để trống' })
  licensePlate: string;

  @ApiPropertyOptional({
    example: 'Honda Vision',
    description: 'Hãng / Dòng xe',
  })
  @IsOptional()
  @IsString({ message: 'brand phải là chuỗi ký tự' })
  brand?: string;
}
