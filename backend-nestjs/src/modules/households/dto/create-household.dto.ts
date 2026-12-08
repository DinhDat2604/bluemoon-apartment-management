import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';

export class CreateHouseholdDto {
  @ApiProperty({ example: 'P1002', description: 'Mã căn hộ (duy nhất)' })
  @IsString({ message: 'apartmentCode phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'apartmentCode không được để trống' })
  apartmentCode: string;

  @ApiProperty({ example: 10, minimum: 1, description: 'Số tầng' })
  @Type(() => Number)
  @IsInt({ message: 'floor phải là số nguyên' })
  @Min(1, { message: 'floor phải lớn hơn hoặc bằng 1' })
  floor: number;

  @ApiProperty({ example: 85.5, description: 'Diện tích căn hộ (m2)' })
  @Type(() => Number)
  @IsNumber({}, { message: 'areaM2 phải là số' })
  @IsPositive({ message: 'areaM2 phải lớn hơn 0' })
  areaM2: number;

  @ApiProperty({ example: 'Nguyễn Văn A', description: 'Họ và tên chủ hộ' })
  @IsString({ message: 'ownerName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'ownerName không được để trống' })
  ownerName: string;

  @ApiProperty({ example: '0912345678', description: 'Số điện thoại chủ hộ' })
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'phone không được để trống' })
  phone: string;
}
