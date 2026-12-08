import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ example: '123456', description: 'Mật khẩu hiện tại' })
  @IsString({ message: 'oldPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'oldPassword không được để trống' })
  oldPassword: string;

  @ApiProperty({ example: '654321', description: 'Mật khẩu mới (tối thiểu 6 ký tự)' })
  @IsString({ message: 'newPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'newPassword không được để trống' })
  @MinLength(6, { message: 'newPassword phải có ít nhất 6 ký tự' })
  newPassword: string;
}
