import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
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
import { ResidenceType } from '../../../../generated/prisma/client';

export class CreateResidentDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID hộ gia đình' })
  @Type(() => Number)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId: number;

  @ApiProperty({ example: 'Nguyễn Minh Quân', description: 'Họ và tên cư dân' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Họ và tên không được để trống' })
  fullName: string;

  @ApiPropertyOptional({
    example: '1992-05-18',
    description: 'Ngày sinh (ISO date YYYY-MM-DD)',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsDateString(
    {},
    { message: 'Ngày sinh phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  dob?: string | null;

  @ApiPropertyOptional({
    example: 'Nam',
    enum: ['Nam', 'Nữ', 'Khác'],
    description: 'Giới tính (Nam, Nữ, Khác)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? null : value,
  )
  @IsIn(['Nam', 'Nữ', 'Khác'], {
    message: 'gender phải là Nam, Nữ hoặc Khác',
  })
  gender?: string | null;

  @ApiProperty({
    example: '001092001234',
    description: 'Số CCCD/CMND (9 hoặc 12 chữ số)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'cccd phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Số CCCD/CMND không được để trống' })
  @Matches(/^(\d{9}|\d{12})$/, {
    message: 'Số CCCD/CMND phải gồm đúng 9 hoặc 12 chữ số',
  })
  cccd: string;

  @ApiPropertyOptional({
    example: '0912001101',
    description: 'Số điện thoại liên hệ (10–11 chữ số, bắt đầu bằng 0)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @Matches(/^0\d{9,10}$/, {
    message: 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    example: '0988001101',
    description: 'Số điện thoại dự phòng / người thân',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @Matches(/^0\d{9,10}$/, {
    message:
      'Số điện thoại dự phòng phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  backupPhone?: string | null;

  @ApiProperty({
    example: 'P0101 Chung cư BlueMoon, Hà Đông, Hà Nội',
    description: 'Địa chỉ thường trú trên CCCD',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'permanentAddress phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Địa chỉ thường trú không được để trống' })
  permanentAddress: string;

  @ApiPropertyOptional({
    example: 'Vợ/Chồng',
    default: 'Thành viên',
    description: 'Quan hệ với chủ hộ (Chủ hộ, Vợ/Chồng, Con, Bố/Mẹ, Người thuê)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || 'Thành viên' : value,
  )
  @IsString({ message: 'relationship phải là chuỗi ký tự' })
  relationship?: string;

  @ApiPropertyOptional({
    enum: ResidenceType,
    default: ResidenceType.THUONG_TRU,
    description: 'Hình thức cư trú (THUONG_TRU hoặc TAM_TRU)',
  })
  @IsOptional()
  @IsEnum(ResidenceType, {
    message: 'residenceType phải là THUONG_TRU hoặc TAM_TRU',
  })
  residenceType?: ResidenceType;

  @ApiProperty({
    example: '2026-01-15',
    description: 'Ngày bắt đầu cư trú (ISO date YYYY-MM-DD)',
  })
  @IsDateString(
    {},
    { message: 'Ngày bắt đầu cư trú phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  startDate: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Đánh dấu làm Chủ hộ của hộ gia đình',
  })
  @IsOptional()
  @IsBoolean({ message: 'isHead phải là kiểu boolean' })
  isHead?: boolean;

  @ApiPropertyOptional({
    default: true,
    description: 'Trạng thái đang cư trú (true: Đang ở, false: Đã chuyển đi)',
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive phải là kiểu boolean' })
  isActive?: boolean;
}
