import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';

export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
export const STRONG_PASSWORD_MESSAGE =
  'Mật khẩu mới phải có ít nhất 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số';

export class ChangePasswordDto {
  @ApiProperty({ example: 'Admin@123', description: 'Mật khẩu hiện tại' })
  @IsString({ message: 'oldPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'oldPassword không được để trống' })
  oldPassword: string;

  @ApiProperty({
    example: 'NewPass@123',
    description: 'Mật khẩu mới',
  })
  @IsString({ message: 'newPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'newPassword không được để trống' })
  @MinLength(6, { message: 'newPassword phải có ít nhất 6 ký tự' })
  newPassword: string;
}

export class PostChangePasswordDto {
  @ApiProperty({ example: 'Tenant@123', description: 'Mật khẩu hiện tại' })
  @IsString({ message: 'currentPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu hiện tại' })
  currentPassword: string;

  @ApiProperty({
    example: 'NewPass@123',
    description:
      'Mật khẩu mới (tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số)',
  })
  @IsString({ message: 'newPassword phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu mới' })
  @Matches(STRONG_PASSWORD_REGEX, {
    message: STRONG_PASSWORD_MESSAGE,
  })
  newPassword: string;
}
