import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'khachthue01', description: 'Tên đăng nhập' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'username phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên đăng nhập không được để trống' })
  @MinLength(3, { message: 'Tên đăng nhập phải có ít nhất 3 ký tự' })
  @MaxLength(50, { message: 'Tên đăng nhập tối đa 50 ký tự' })
  username: string;

  @ApiProperty({
    example: 'Tenant@123',
    description:
      'Mật khẩu (tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số)',
  })
  @IsString({ message: 'password phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
    message:
      'Mật khẩu phải có ít nhất 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số',
  })
  password: string;

  @ApiProperty({
    example: 'Nguyễn Văn Khách',
    description: 'Họ và tên người đăng ký',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Họ và tên không được để trống' })
  fullName: string;

  @ApiPropertyOptional({
    example: '0912345678',
    description: 'Số điện thoại liên hệ (10–11 chữ số, tùy chọn)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === '' || value === null) return undefined;
    return typeof value === 'string' ? value.trim() : value;
  })
  @Matches(/^0\d{9,10}$/, {
    message: 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng số 0',
  })
  phone?: string;
}
