import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
} from 'class-validator';
import { FeeType } from '../../../../generated/prisma/client';

export class CreateCampaignDto {
  @ApiProperty({
    example: 'Phí quản lý chung cư Tháng 12/2026',
    description: 'Tên đợt thu phí / đóng góp',
  })
  @IsString({ message: 'title phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'title không được để trống' })
  title: string;

  @ApiProperty({
    enum: FeeType,
    example: FeeType.PHI_QUAN_LY,
    description: 'Loại khoản thu',
  })
  @IsEnum(FeeType, { message: 'feeType không hợp lệ' })
  feeType: FeeType;

  @ApiProperty({
    example: 7000,
    minimum: 0,
    description: 'Đơn giá (đ/m2 với phí bắt buộc, 0 với quỹ tự nguyện)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'unitPrice phải là số' })
  @Min(0, { message: 'unitPrice phải lớn hơn hoặc bằng 0' })
  unitPrice: number;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Ngày bắt đầu đợt thu (ISO 8601)',
  })
  @IsDateString({}, { message: 'startDate phải là chuỗi ngày hợp lệ (ISO 8601)' })
  startDate: string;

  @ApiProperty({
    example: '2026-12-15',
    description: 'Hạn nộp phí (ISO 8601)',
  })
  @IsDateString({}, { message: 'dueDate phải là chuỗi ngày hợp lệ (ISO 8601)' })
  dueDate: string;
}
