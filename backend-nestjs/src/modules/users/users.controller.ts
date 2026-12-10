import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AssignUserDto } from './dto/assign-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lấy danh sách tài khoản hệ thống kèm hồ sơ cư dân, hộ gia đình và căn hộ liên kết (chỉ ADMIN_BQT)',
  })
  findAll(@Query() query: QueryUsersDto) {
    return this.usersService.findAll(query);
  }

  @Post('assign')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cấp tài khoản mới hoặc liên kết tài khoản RESIDENT đã đăng ký với hồ sơ cư dân (chỉ ADMIN_BQT)',
  })
  assign(@Body() dto: AssignUserDto, @CurrentUser('id') adminId: number) {
    return this.usersService.assign(dto, adminId);
  }

  @Patch(':id/toggle-active')
  @ApiOperation({
    summary: 'Khóa hoặc mở khóa tài khoản người dùng (chỉ ADMIN_BQT)',
  })
  toggleActive(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') adminId: number,
  ) {
    return this.usersService.toggleActive(id, adminId);
  }
}
