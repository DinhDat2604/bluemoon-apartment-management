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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateResidentDto } from './dto/create-resident.dto';
import { QueryResidentDto } from './dto/query-resident.dto';
import { UpdateResidentStatusDto } from './dto/update-resident-status.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';
import { ResidentsService } from './residents.service';

@ApiTags('Residents')
@ApiBearerAuth()
@Controller('residents')
export class ResidentsController {
  constructor(private readonly residentsService: ResidentsService) {}

  @Get()
  @ApiOperation({
    summary: 'Tra cứu danh sách nhân khẩu toàn chung cư có phân trang và bộ lọc',
  })
  findAll(@Query() query: QueryResidentDto) {
    return this.residentsService.findAll(query);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Xem lịch sử biến động cư trú của nhân khẩu' })
  getHistory(@Param('id', ParseIntPipe) id: number) {
    return this.residentsService.getHistory(id);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm nhân khẩu mới vào hộ gia đình' })
  create(
    @Body() dto: CreateResidentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật thông tin nhân khẩu hoặc chuyển hộ khẩu',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.update(id, dto, userId);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Khai báo biến động nhân khẩu (tạm trú, tạm vắng, chuyển đi)',
  })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentStatusDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.updateStatus(id, dto, userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hồ sơ nhân khẩu' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.residentsService.remove(id);
  }
}
