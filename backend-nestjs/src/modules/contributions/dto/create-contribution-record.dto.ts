import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { PaymentMethod } from '../../../../generated/prisma/client';

function toNullableInt({ value }: TransformFnParams): unknown {
  if (value === null) return null;
  if (value === '' || value === undefined) return undefined;
  return Number(value);
}

export class CreateContributionRecordDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'ID hộ gia đình đóng góp (nếu chọn theo hộ)',
  })
  @IsOptional()
  @Transform(toNullableInt)
  @IsInt({ message: 'householdId phải là số nguyên' })
  @Min(1, { message: 'householdId phải lớn hơn hoặc bằng 1' })
  householdId?: number | null;

  @ApiPropertyOptional({
    example: 2,
    minimum: 1,
    description: 'ID cư dân cụ thể đóng góp (Chủ hộ hoặc thành viên khác)',
  })
  @IsOptional()
  @Transform(toNullableInt)
  @IsInt({ message: 'residentId phải là số nguyên' })
  @Min(1, { message: 'residentId phải lớn hơn hoặc bằng 1' })
  residentId?: number | null;

  @ApiPropertyOptional({
    example: 'P0101',
    description: 'Mã căn hộ ghi nhận (tự điền từ Hộ/Cư dân nếu bỏ trống)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase() || undefined
      : value,
  )
  @IsString({ message: 'apartmentCode phải là chuỗi ký tự' })
  apartmentCode?: string;

  @ApiPropertyOptional({
    example: 'HH-0101',
    description: 'Mã hộ gia đình ghi nhận (tự điền từ Hộ/Cư dân nếu bỏ trống)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase() || undefined
      : value,
  )
  @IsString({ message: 'householdCode phải là chuỗi ký tự' })
  householdCode?: string;

  @ApiPropertyOptional({
    example: 'Phạm Thị Lan Hương',
    description:
      'Tên người trực tiếp đóng góp (tự điền từ Resident/Household nếu bỏ trống)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'contributorName phải là chuỗi ký tự' })
  contributorName?: string;

  @ApiPropertyOptional({
    example: 'Vợ/Chồng',
    description: 'Vai trò trong hộ gia đình (tự điền từ Resident nếu bỏ trống)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'relationship phải là chuỗi ký tự' })
  relationship?: string;

  @ApiProperty({
    example: 500000,
    description: 'Số tiền đóng góp (lớn hơn 0, không giới hạn mức tối đa)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'amount phải là số hợp lệ' })
  @IsPositive({ message: 'Số tiền đóng góp phải lớn hơn 0' })
  amount: number;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    default: PaymentMethod.TIEN_MAT,
    description: 'Hình thức đóng góp (TIEN_MAT hoặc CHUYEN_KHOAN)',
  })
  @IsOptional()
  @IsEnum(PaymentMethod, {
    message: 'paymentMethod phải là TIEN_MAT hoặc CHUYEN_KHOAN',
  })
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    example: '2026-12-10T09:00:00Z',
    description: 'Thời điểm ghi nhận đóng góp (ISO datetime/date)',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'contributedAt phải là định dạng ngày/giờ ISO hợp lệ' },
  )
  contributedAt?: string;

  @ApiPropertyOptional({
    example: 'Ủng hộ trực tiếp tại bàn lễ tân sảnh B',
    description: 'Ghi chú thêm cho lượt đóng góp',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'note phải là chuỗi ký tự' })
  note?: string | null;
}
