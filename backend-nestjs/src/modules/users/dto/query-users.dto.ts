import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { Role } from '../../../../generated/prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryUsersDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: Role,
    description: 'Lọc theo vai trò (ADMIN_BQT, STAFF_BQT, RESIDENT)',
  })
  @IsOptional()
  @IsEnum(Role, { message: 'role phải là ADMIN_BQT, STAFF_BQT hoặc RESIDENT' })
  role?: Role;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Lọc theo trạng thái kích hoạt (true / false)',
  })
  @IsOptional()
  @Transform(({ value, obj }) => {
    const raw =
      obj && typeof obj === 'object' && 'isActive' in obj
        ? (obj as Record<string, unknown>).isActive
        : value;
    return raw === 'true' || raw === true
      ? true
      : raw === 'false' || raw === false
        ? false
        : undefined;
  })
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;
}
