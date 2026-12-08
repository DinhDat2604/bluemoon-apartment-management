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

  @Post()
  @ApiOperation({ summary: 'Thêm nhân khẩu mới vào hộ gia đình' })
  create(@Body() dto: CreateResidentDto) {
    return this.residentsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật thông tin nhân khẩu hoặc chuyển hộ khẩu',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentDto,
  ) {
    return this.residentsService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Khai báo biến động nhân khẩu (tạm trú, tạm vắng, chuyển đi)',
  })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentStatusDto,
  ) {
    return this.residentsService.updateStatus(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hồ sơ nhân khẩu' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.residentsService.remove(id);
  }
}
