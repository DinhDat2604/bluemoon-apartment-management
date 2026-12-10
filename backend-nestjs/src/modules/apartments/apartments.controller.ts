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
import { ApartmentsService } from './apartments.service';
import { CreateApartmentDto } from './dto/create-apartment.dto';
import { QueryApartmentDto } from './dto/query-apartment.dto';
import { QueryApartmentVisualMapDto } from './dto/query-visual-map.dto';
import { UpdateApartmentDto } from './dto/update-apartment.dto';

@ApiTags('Apartments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('apartments')
export class ApartmentsController {
  constructor(private readonly apartmentsService: ApartmentsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lấy danh sách căn hộ 30 tầng có phân trang, tìm kiếm, lọc tầng/trạng thái',
  })
  findAll(@Query() query: QueryApartmentDto) {
    return this.apartmentsService.findAll(query);
  }

  @Get('visual-map')
  @ApiOperation({
    summary:
      'Sơ đồ trực quan Tòa chung cư BlueMoon 30 tầng (lọc khoảng tầng, trạng thái, từ khóa)',
  })
  getVisualMap(@Query() query: QueryApartmentVisualMapDto) {
    return this.apartmentsService.getVisualMap(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết căn hộ kèm thông tin hộ gia đình và hóa đơn gần nhất',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.apartmentsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm căn hộ mới (tầng 1-30)' })
  create(
    @Body() dto: CreateApartmentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.apartmentsService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật toàn bộ thông tin căn hộ' })
  updatePut(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApartmentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.apartmentsService.update(id, dto, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin hoặc trạng thái căn hộ' })
  updatePatch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApartmentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.apartmentsService.update(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa căn hộ (chỉ ADMIN_BQT, chặn xóa khi đang có hộ gia đình)',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.apartmentsService.remove(id, userId);
  }
}
