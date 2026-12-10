import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateFeeConfigDto {
  @ApiProperty({ example: 'DIEN', description: 'Mã khoản thu (duy nhất)' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'code phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mã khoản thu không được để trống' })
  code: string;

  @ApiProperty({ example: 'Tiền điện', description: 'Tên khoản thu' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'name phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên khoản thu không được để trống' })
  name: string;

  @ApiProperty({ example: 'kWh', description: 'Đơn vị tính' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'unit phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Đơn vị tính không được để trống' })
  unit: string;

  @ApiProperty({
    example: 3800,
    minimum: 0,
    description: 'Đơn giá hiện hành (VNĐ)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Đơn giá phải là số hợp lệ' })
  @Min(0, { message: 'Đơn giá phải lớn hơn hoặc bằng 0' })
  unitPrice: number;

  @ApiPropertyOptional({
    example: 'PER_M2',
    enum: ['PER_M2', 'METER', 'FIXED'],
    default: 'FIXED',
    description:
      'Cách tính phí: PER_M2 (theo diện tích m²), METER (theo chỉ số đồng hồ), FIXED (cố định theo hộ)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || undefined : value,
  )
  @IsIn(['PER_M2', 'METER', 'FIXED'], {
    message: 'calcType phải là PER_M2, METER hoặc FIXED',
  })
  calcType?: 'PER_M2' | 'METER' | 'FIXED';

  @ApiPropertyOptional({
    default: false,
    description:
      'true: khoản thu định kỳ hàng tháng (PER_M2/FIXED); false: tính theo chỉ số đồng hồ (METER)',
  })
  @IsOptional()
  @IsBoolean({ message: 'isFixedMonthly phải là kiểu boolean' })
  isFixedMonthly?: boolean;
}
