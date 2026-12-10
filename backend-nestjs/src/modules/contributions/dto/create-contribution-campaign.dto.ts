import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { CampaignStatus } from '../../../../generated/prisma/client';

function toNullableNumber({ value }: TransformFnParams): unknown {
  if (value === null) return null;
  if (value === '' || value === undefined) return undefined;
  return Number(value);
}

function toNullableDateString({ value }: TransformFnParams): unknown {
  if (value === null || value === '') return null;
  return value;
}

export class CreateContributionCampaignDto {
  @ApiPropertyOptional({
    example: 'QUY-VI-NGUOI-NGHEO-2026',
    description: 'Mã đợt vận động (duy nhất; nếu bỏ trống hệ thống tự sinh)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase() || undefined
      : value,
  )
  @IsString({ message: 'code phải là chuỗi ký tự' })
  @MaxLength(64, { message: 'code tối đa 64 ký tự' })
  code?: string;

  @ApiProperty({
    example: 'Ủng hộ Quỹ Vì người nghèo năm 2026',
    description: 'Tên đợt vận động quyên góp tự nguyện',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'title phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên đợt vận động không được để trống' })
  title: string;

  @ApiPropertyOptional({
    example: 'BQT phối hợp Tổ dân phố & UBND Phường',
    description: 'Đơn vị tổ chức / phát động',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'organizer phải là chuỗi ký tự' })
  organizer?: string;

  @ApiPropertyOptional({
    example: 'Vận động cư dân chung cư BlueMoon ủng hộ hộ nghèo địa phương.',
    description: 'Mô tả nội dung đợt vận động',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'description phải là chuỗi ký tự' })
  description?: string | null;

  @ApiPropertyOptional({
    example: 200000,
    minimum: 0,
    description: 'Mức ủng hộ gợi ý (không bắt buộc, 0 hoặc null nếu tùy tâm)',
  })
  @IsOptional()
  @Transform(toNullableNumber)
  @IsNumber({}, { message: 'suggestedAmount phải là số hợp lệ' })
  @Min(0, { message: 'suggestedAmount phải lớn hơn hoặc bằng 0' })
  suggestedAmount?: number | null;

  @ApiProperty({
    example: '2026-10-01',
    description: 'Ngày bắt đầu đợt vận động (YYYY-MM-DD)',
  })
  @IsDateString(
    {},
    { message: 'startDate phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  startDate: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Ngày kết thúc dự kiến (YYYY-MM-DD)',
  })
  @IsOptional()
  @Transform(toNullableDateString)
  @IsDateString(
    {},
    { message: 'endDate phải là định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  endDate?: string | null;

  @ApiPropertyOptional({
    enum: CampaignStatus,
    default: CampaignStatus.DANG_MO,
    description: 'Trạng thái đợt vận động (DANG_MO hoặc DA_DONG)',
  })
  @IsOptional()
  @IsEnum(CampaignStatus, {
    message: 'status phải là DANG_MO hoặc DA_DONG',
  })
  status?: CampaignStatus;
}
