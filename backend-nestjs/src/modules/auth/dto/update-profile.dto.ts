import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Minh Tuấn', description: 'Họ và tên' })
  @IsOptional()
  @IsString({ message: 'fullName phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'fullName không được để trống' })
  fullName?: string;

  @ApiPropertyOptional({ example: '0901234567', description: 'Số điện thoại' })
  @IsOptional()
  @IsString({ message: 'phone phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'phone không được để trống' })
  phone?: string;
}
