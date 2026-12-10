import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import {
  HouseholdType,
  ResidenceType,
} from '../../../../generated/prisma/client';

export class CreateHouseholdDto {
  @ApiPropertyOptional({
    example: 'HH-0101',
    description:
      'Mã hộ gia đình (duy nhất; nếu bỏ trống sẽ tự sinh theo mã căn hộ)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase() || undefined
      : value,
  )
  @IsString({ message: 'householdCode phải là chuỗi ký tự' })
  householdCode?: string;

  @ApiProperty({ example: 1, minimum: 1, description: 'ID căn hộ liên kết' })
  @Type(() => Number)
  @IsInt({ message: 'apartmentId phải là số nguyên' })
  @Min(1, { message: 'apartmentId phải lớn hơn hoặc bằng 1' })
  apartmentId: number;

  @ApiProperty({ example: 'Nguyễn Văn Hùng', description: 'Họ tên chủ hộ' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'headName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên chủ hộ không được để trống' })
  headName: string;

  @ApiProperty({
    example: '0912001101',
    description: 'Số điện thoại liên hệ chính của hộ',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @Matches(/^0\d{9,10}$/, {
    message: 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  phone: string;

  @ApiPropertyOptional({
    enum: HouseholdType,
    default: HouseholdType.CHINH_CHU,
    description: 'Hình thức hộ (CHINH_CHU hoặc THUE_NHA)',
  })
  @IsOptional()
  @IsEnum(HouseholdType, {
    message: 'type phải là CHINH_CHU hoặc THUE_NHA',
  })
  type?: HouseholdType;

  @ApiProperty({
    example: '2026-01-15',
    description: 'Ngày dọn vào ở (ISO date YYYY-MM-DD)',
  })
  @IsDateString(
    {},
    { message: 'moveInDate phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  moveInDate: string;

  @ApiPropertyOptional({
    example: '001085001101',
    description:
      'Số CCCD của Chủ hộ (nếu truyền sẽ tự động khởi tạo bản ghi Resident Chủ hộ)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @Matches(/^(\d{9}|\d{12})$/, {
    message: 'Số CCCD Chủ hộ phải gồm đúng 9 hoặc 12 chữ số',
  })
  headCccd?: string;

  @ApiPropertyOptional({
    example: 'P0101 Chung cư BlueMoon, Hà Đông, Hà Nội',
    description: 'Địa chỉ thường trú của Chủ hộ',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'headPermanentAddress phải là chuỗi ký tự' })
  headPermanentAddress?: string;

  @ApiPropertyOptional({
    example: '1985-04-12',
    description: 'Ngày sinh Chủ hộ (ISO date)',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'headDob phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  headDob?: string;

  @ApiPropertyOptional({
    example: 'Nam',
    enum: ['Nam', 'Nữ', 'Khác'],
    description: 'Giới tính Chủ hộ',
  })
  @IsOptional()
  @IsIn(['Nam', 'Nữ', 'Khác'], {
    message: 'headGender phải là Nam, Nữ hoặc Khác',
  })
  headGender?: string;

  @ApiPropertyOptional({
    enum: ResidenceType,
    description: 'Hình thức cư trú của Chủ hộ (THUONG_TRU hoặc TAM_TRU)',
  })
  @IsOptional()
  @IsEnum(ResidenceType, {
    message: 'headResidenceType phải là THUONG_TRU hoặc TAM_TRU',
  })
  headResidenceType?: ResidenceType;

  @ApiPropertyOptional({
    example: '0988001101',
    description: 'Số điện thoại dự phòng của Chủ hộ',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @Matches(/^0\d{9,10}$/, {
    message: 'headBackupPhone phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  headBackupPhone?: string | null;
}
