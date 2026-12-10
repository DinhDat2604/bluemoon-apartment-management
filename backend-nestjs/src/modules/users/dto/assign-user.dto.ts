import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  STRONG_PASSWORD_MESSAGE,
  STRONG_PASSWORD_REGEX,
} from '../../auth/dto/change-password.dto';

export class AssignUserDto {
  @ApiProperty({
    example: 1,
    minimum: 1,
    description: 'ID hồ sơ cư dân (Resident) cần gán tài khoản',
  })
  @Type(() => Number)
  @IsInt({ message: 'residentId phải là số nguyên' })
  @Min(1, { message: 'residentId phải lớn hơn hoặc bằng 1' })
  residentId: number;

  @ApiPropertyOptional({
    example: 5,
    description:
      'ID tài khoản RESIDENT đã tự đăng ký (dùng khi liên kết tài khoản có sẵn)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'userId phải là số nguyên' })
  @Min(1, { message: 'userId phải lớn hơn hoặc bằng 1' })
  userId?: number;

  @ApiPropertyOptional({
    example: 'resident_p0101',
    description: 'Tên đăng nhập mới (khi cấp tài khoản mới cho cư dân)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'username phải là chuỗi ký tự' })
  @MinLength(3, { message: 'Tên đăng nhập phải có ít nhất 3 ký tự' })
  @MaxLength(50, { message: 'Tên đăng nhập tối đa 50 ký tự' })
  username?: string;

  @ApiPropertyOptional({
    example: 'Tenant@123',
    description:
      'Mật khẩu khởi tạo (tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số)',
  })
  @IsOptional()
  @IsString({ message: 'password phải là chuỗi ký tự' })
  @Matches(STRONG_PASSWORD_REGEX, {
    message: STRONG_PASSWORD_MESSAGE,
  })
  password?: string;

  @ApiPropertyOptional({
    example: 'Nguyễn Minh Anh',
    description: 'Họ tên hiển thị (mặc định lấy từ hồ sơ khách thuê)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  fullName?: string;

  @ApiPropertyOptional({
    example: '0912001001',
    description: 'Số điện thoại (mặc định lấy từ hồ sơ khách thuê)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  phone?: string;
}
