import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentMethod } from '../../../../generated/prisma/client';

export class QueryCampaignDetailDto {
  @ApiPropertyOptional({
    example: 'P0101',
    description: 'Tìm kiếm theo mã căn hộ, mã hộ gia đình hoặc tên người đóng',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'keyword phải là chuỗi ký tự' })
  keyword?: string;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    description: 'Lọc theo hình thức đóng góp (TIEN_MAT hoặc CHUYEN_KHOAN)',
  })
  @IsOptional()
  @IsEnum(PaymentMethod, {
    message: 'paymentMethod phải là TIEN_MAT hoặc CHUYEN_KHOAN',
  })
  paymentMethod?: PaymentMethod;
}
