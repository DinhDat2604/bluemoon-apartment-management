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
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { QueryVehicleDto } from './dto/query-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehiclesService } from './vehicles.service';

@ApiTags('Vehicles')
@ApiBearerAuth()
@Controller()
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get('vehicles')
  @ApiOperation({
    summary: 'Lấy danh sách phương tiện toàn chung cư có phân trang và bộ lọc',
  })
  findAll(@Query() query: QueryVehicleDto) {
    return this.vehiclesService.findAll(query);
  }

  @Get('households/:householdId/vehicles')
  @ApiOperation({
    summary:
      'Lấy danh sách phương tiện đang hoạt động của hộ kèm tổng phí gửi xe hàng tháng',
  })
  findActiveByHousehold(
    @Param('householdId', ParseIntPipe) householdId: number,
  ) {
    return this.vehiclesService.findActiveByHousehold(householdId);
  }

  @Post('vehicles')
  @ApiOperation({ summary: 'Đăng ký phương tiện mới cho hộ gia đình' })
  create(@Body() dto: CreateVehicleDto) {
    return this.vehiclesService.create(dto);
  }

  @Put('vehicles/:id')
  @ApiOperation({
    summary: 'Cập nhật thông tin phương tiện hoặc trạng thái gửi xe',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.update(id, dto);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete('vehicles/:id')
  @ApiOperation({ summary: 'Xóa bản ghi phương tiện (chỉ ADMIN_BQT)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vehiclesService.remove(id);
  }
}
