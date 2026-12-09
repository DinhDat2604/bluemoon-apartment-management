import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { RoomStatus } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryRoomDto extends PaginationDto {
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
