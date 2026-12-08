import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../../../generated/prisma/client';

export class RegisterDto {
  @ApiProperty({ example: 'staff01', description: 'Tên đăng nhập' })
  @IsString({ message: 'username phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'username không được để trống' })
  @MinLength(3, { message: 'username phải có ít nhất 3 ký tự' })
  @MaxLength(50, { message: 'username tối đa 50 ký tự' })
  username: string;

  @ApiProperty({ example: '123456', description: 'Mật khẩu (tối thiểu 6 ký tự)' })
  @IsString({ message: 'password phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'password không được để trống' })
  @MinLength(6, { message: 'password phải có ít nhất 6 ký tự' })
  password: string;

  @ApiProperty({ example: 'Nguyễn Văn B', description: 'Họ và tên cán bộ BQT' })
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'fullName không được để trống' })
  fullName: string;

  @ApiProperty({ example: '0912345678', description: 'Số điện thoại liên hệ' })
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'phone không được để trống' })
  phone: string;

  @ApiPropertyOptional({
    enum: Role,
    default: Role.STAFF_BQT,
    description: 'Vai trò trong Ban quản trị',
  })
  @IsOptional()
  @IsEnum(Role, { message: 'role phải là ADMIN_BQT hoặc STAFF_BQT' })
  role?: Role;
}
