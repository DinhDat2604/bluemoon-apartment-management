import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { QueryHouseholdDto } from './dto/query-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';
import { HouseholdsService } from './households.service';

@ApiTags('Households')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('households')
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lấy danh sách hộ gia đình (lọc theo hình thức, tầng, tìm theo mã hộ/căn hộ/chủ hộ/SĐT)',
  })
  findAll(@Query() query: QueryHouseholdDto) {
    return this.householdsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết hộ gia đình và danh sách toàn bộ thành viên',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.householdsService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary:
      'Tạo hộ gia đình mới, tự động tạo Chủ hộ (nếu có CCCD) và cập nhật trạng thái căn hộ',
  })
  create(
    @Body() dto: CreateHouseholdDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.householdsService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin hộ gia đình' })
  updatePut(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHouseholdDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.householdsService.update(id, dto, userId);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Cập nhật thông tin, chuyển căn hộ hoặc kết thúc cư trú của hộ gia đình',
  })
  updatePatch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHouseholdDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.householdsService.update(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({
    summary:
      'Xóa hộ gia đình (chỉ ADMIN_BQT, chặn nếu còn hóa đơn chưa thanh toán)',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.householdsService.remove(id, userId);
  }
}
