import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { RoomStatus } from '../../../../generated/prisma/client';

export class QueryVisualMapDto {
  @ApiPropertyOptional({
    example: 'Cơ sở 1',
    description: 'Lọc theo địa chỉ cơ sở / tòa nhà',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString({ message: 'address phải là chuỗi ký tự' })
  address?: string;

  @ApiPropertyOptional({
    enum: RoomStatus,
    description: 'Lọc theo trạng thái phòng (CON_TRONG hoặc DA_CHO_THUE)',
  })
  @IsOptional()
  @IsEnum(RoomStatus, {
    message: 'status phải là CON_TRONG hoặc DA_CHO_THUE',
  })
  status?: RoomStatus;
}
