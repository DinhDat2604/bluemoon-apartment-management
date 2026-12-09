import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { RoomStatus } from '../../../../generated/prisma/client';

export class CreateRoomDto {
  @ApiProperty({ example: 'P101', description: 'Mã phòng (duy nhất)' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'roomCode phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mã phòng không được để trống' })
  roomCode: string;

  @ApiProperty({
    example: 'Cơ sở 1 - Tòa A BlueMoon',
    description: 'Địa chỉ cơ sở / tòa nhà',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'address phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Địa chỉ không được để trống' })
  address: string;

  @ApiProperty({ example: 1, description: 'Tầng' })
  @Type(() => Number)
  @IsInt({ message: 'Tầng phải là số nguyên' })
  floor: number;

  @ApiProperty({
    example: 3500000,
    minimum: 0,
    description: 'Giá thuê cơ bản hàng tháng (VNĐ)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Giá thuê cơ bản phải là số' })
  @Min(0, { message: 'Giá thuê cơ bản phải lớn hơn hoặc bằng 0' })
  basePrice: number;

  @ApiPropertyOptional({
    enum: RoomStatus,
    default: RoomStatus.CON_TRONG,
    description: 'Trạng thái phòng',
  })
  @IsOptional()
  @IsEnum(RoomStatus, {
    message: 'Trạng thái phòng phải là CON_TRONG hoặc DA_CHO_THUE',
  })
  status?: RoomStatus;
}
