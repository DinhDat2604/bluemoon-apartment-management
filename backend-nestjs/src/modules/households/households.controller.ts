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
import { CreateHouseholdDto } from './dto/create-household.dto';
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

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hộ gia đình' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.householdsService.remove(id);
  }
}
