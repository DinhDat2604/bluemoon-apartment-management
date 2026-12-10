import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApartmentStatus } from '../../../../generated/prisma/client';

export class CreateApartmentDto {
  @ApiProperty({
    example: 'P1506',
    description: 'Mã căn hộ (duy nhất, tự chuẩn hóa in hoa)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'apartmentCode phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mã căn hộ không được để trống' })
  apartmentCode: string;

  @ApiProperty({
    example: 15,
    minimum: 1,
    maximum: 30,
    description: 'Tầng căn hộ (1 - 30)',
  })
  @Type(() => Number)
  @IsInt({ message: 'Tầng phải là số nguyên' })
  @Min(1, { message: 'Tầng phải từ 1 đến 30' })
  @Max(30, { message: 'Tầng phải từ 1 đến 30' })
  floor: number;

  @ApiProperty({
    example: 82.5,
    minimum: 1,
    description: 'Diện tích căn hộ (m²)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Diện tích phải là số hợp lệ' })
  @Min(1, { message: 'Diện tích phải lớn hơn 0' })
  area: number;

  @ApiPropertyOptional({
    enum: ApartmentStatus,
    default: ApartmentStatus.TRONG,
    description: 'Trạng thái căn hộ (TRONG, CHINH_CHU, CHO_THUE)',
  })
  @IsOptional()
  @IsEnum(ApartmentStatus, {
    message: 'status phải là TRONG, CHINH_CHU hoặc CHO_THUE',
  })
  status?: ApartmentStatus;

  @ApiPropertyOptional({
    example: 'Căn hộ góc ban công Đông Nam',
    description: 'Ghi chú căn hộ',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'note phải là chuỗi ký tự' })
  note?: string;
}
