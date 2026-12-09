import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ResidentStatus } from '../../../../generated/prisma/client';

export class UpdateResidentStatusDto {
  @ApiProperty({
    enum: ResidentStatus,
    example: ResidentStatus.TAM_VANG,
    description: 'Trạng thái cư trú mới',
  })
  @IsEnum(ResidentStatus, { message: 'status không hợp lệ' })
  status: ResidentStatus;

  @ApiPropertyOptional({
    example: 'Đi công tác dài hạn tại TP.HCM',
    description: 'Ghi chú lý do tạm trú, tạm vắng hoặc nơi chuyển đến',
  })
  @IsOptional()
  @IsString({ message: 'note phải là chuỗi ký tự' })
  note?: string;

  @ApiPropertyOptional({
    example: '2027-06-30',
    description: 'Ngày hết hạn tạm trú (ISO date, áp dụng khi khai báo tạm trú)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'tempResidenceEndDate phải là ngày hợp lệ (YYYY-MM-DD)' })
  tempResidenceEndDate?: string;
}
