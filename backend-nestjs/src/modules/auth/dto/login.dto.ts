import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin', description: 'Tên đăng nhập' })
  @IsString({ message: 'username phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'username không được để trống' })
  username: string;

  @ApiProperty({ example: '123456', description: 'Mật khẩu' })
  @IsString({ message: 'password phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'password không được để trống' })
  password: string;
}
