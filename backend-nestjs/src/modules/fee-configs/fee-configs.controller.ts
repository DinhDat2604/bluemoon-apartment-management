import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateFeeConfigDto } from './dto/create-fee-config.dto';
import { UpdateFeeConfigDto } from './dto/update-fee-config.dto';
import { FeeConfigsService } from './fee-configs.service';

@ApiTags('FeeConfigs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('fee-configs')
export class FeeConfigsController {
  constructor(private readonly feeConfigsService: FeeConfigsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách toàn bộ danh mục khoản thu & đơn giá hiện hành',
  })
  findAll() {
    return this.feeConfigsService.findAll();
  }

  @Roles(Role.ADMIN_BQT)
  @Post()
  @ApiOperation({ summary: 'Thêm danh mục đơn giá mới (chỉ ADMIN_BQT)' })
  create(
    @Body() dto: CreateFeeConfigDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.feeConfigsService.create(dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Patch(':id')
  @ApiOperation({
    summary: 'Cập nhật đơn giá hoặc thông tin khoản thu (chỉ ADMIN_BQT)',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeeConfigDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.feeConfigsService.update(id, dto, userId);
  }
}
