import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { QueryFeeNoticesDto } from './dto/query-fee-notices.dto';
import { QueryHouseholdDto } from './dto/query-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';
import { HouseholdsService } from './households.service';

@ApiTags('Households')
@ApiBearerAuth()
@Controller('households')
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách hộ gia đình có phân trang và bộ lọc' })
  findAll(@Query() query: QueryHouseholdDto) {
    return this.householdsService.findAll(query);
  }

  @Get('fee-notices')
  @ApiOperation({
    summary:
      'Lấy dữ liệu Phiếu báo phí hợp nhất (xe đang gửi + các khoản chưa đóng) cho hộ gia đình',
  })
  getFeeNotices(@Query() query: QueryFeeNoticesDto) {
    return this.householdsService.getFeeNotices(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết hộ gia đình kèm nhân khẩu và tổng tiền đang nợ',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.householdsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm hộ gia đình mới' })
  create(@Body() dto: CreateHouseholdDto) {
    return this.householdsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin hộ gia đình' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHouseholdDto,
  ) {
    return this.householdsService.update(id, dto);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hộ gia đình (chỉ ADMIN_BQT)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.householdsService.remove(id, userId);
  }
}
