import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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
import { ResidentStatus } from '../../../../generated/prisma/client';

export class CreateResidentDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID hộ gia đình' })
  @Type(() => Number)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId: number;

  @ApiProperty({ example: 'Nguyễn Văn A', description: 'Họ và tên nhân khẩu' })
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'fullName không được để trống' })
  fullName: string;

  @ApiProperty({
    example: '1990-05-15',
    description: 'Ngày sinh (định dạng ISO YYYY-MM-DD)',
  })
  @IsDateString({}, { message: 'dob phải là chuỗi ngày hợp lệ (ISO 8601)' })
  dob: string;

  @ApiProperty({
    example: '001090012345',
    description: 'Số CCCD (đúng 12 chữ số)',
  })
  @IsString({ message: 'cccd phải là chuỗi ký tự' })
  @Matches(/^\d{12}$/, { message: 'cccd phải gồm đúng 12 chữ số' })
  cccd: string;

  @ApiProperty({
    example: 'Nam',
    enum: ['Nam', 'Nữ'],
    description: 'Giới tính (Nam hoặc Nữ)',
  })
  @IsIn(['Nam', 'Nữ'], { message: 'gender phải là Nam hoặc Nữ' })
  gender: string;

  @ApiProperty({
    example: 'Chủ hộ',
    description: 'Quan hệ với chủ hộ (Chủ hộ, Vợ/Chồng, Con, Người thuê...)',
  })
  @IsString({ message: 'relationship phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'relationship không được để trống' })
  relationship: string;

  @ApiPropertyOptional({
    enum: ResidentStatus,
    default: ResidentStatus.THUONG_TRU,
    description: 'Trạng thái cư trú',
  })
  @IsOptional()
  @IsEnum(ResidentStatus, { message: 'status không hợp lệ' })
  status?: ResidentStatus;

  @ApiPropertyOptional({
    example: 'Đăng ký thường trú cùng gia đình',
    description: 'Ghi chú thêm',
  })
  @IsOptional()
  @IsString({ message: 'note phải là chuỗi ký tự' })
  note?: string;

  @ApiPropertyOptional({
    example: '2027-06-30',
    description: 'Ngày hết hạn tạm trú (ISO date, nếu là nhân khẩu tạm trú)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'tempResidenceEndDate phải là ngày hợp lệ (YYYY-MM-DD)' })
  tempResidenceEndDate?: string;
}
