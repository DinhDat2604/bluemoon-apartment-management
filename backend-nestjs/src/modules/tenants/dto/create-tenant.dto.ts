import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class CreateTenantDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'ID phòng thuê' })
  @Type(() => Number)
  @IsInt({ message: 'roomId phải là số nguyên' })
  @Min(1, { message: 'roomId phải lớn hơn hoặc bằng 1' })
  roomId: number;

  @ApiProperty({ example: 'Nguyễn Minh Anh', description: 'Họ và tên khách thuê' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Họ và tên không được để trống' })
  fullName: string;

  @ApiProperty({
    example: '001198001001',
    description: 'Số CCCD/CMND (9 hoặc 12 chữ số)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'cccd phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Số CCCD/CMND không được để trống' })
  @Matches(/^(\d{9}|\d{12})$/, {
    message: 'Số CCCD/CMND phải gồm đúng 9 hoặc 12 chữ số',
  })
  cccd: string;

  @ApiProperty({
    example: '0912001001',
    description: 'Số điện thoại liên hệ (10–11 chữ số, bắt đầu bằng 0)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @Matches(/^0\d{9,10}$/, {
    message: 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  phone: string;

  @ApiPropertyOptional({
    example: '0988001001',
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
    example: 'Xã Hải Bối, Đông Anh, Hà Nội',
    description: 'Địa chỉ thường trú trên CCCD',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'permanentAddress phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Địa chỉ thường trú không được để trống' })
  permanentAddress: string;

  @ApiProperty({
    example: '2026-01-15',
    description: 'Ngày bắt đầu vào ở (ISO date)',
  })
  @IsDateString(
    {},
    { message: 'Ngày bắt đầu ở phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  startDate: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Đặt làm người thuê chính đại diện của phòng',
  })
  @IsOptional()
  @IsBoolean({ message: 'isPrimary phải là kiểu boolean' })
  isPrimary?: boolean;

  @ApiPropertyOptional({
    default: true,
    description: 'Trạng thái đang cư trú (true: Đang ở, false: Đã trả phòng)',
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive phải là kiểu boolean' })
  isActive?: boolean;
}
