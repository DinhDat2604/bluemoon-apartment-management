import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { QueryCampaignDto } from './dto/query-campaign.dto';

@ApiTags('Campaigns')
@ApiBearerAuth()
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Post()
  @ApiOperation({
    summary: 'Tạo đợt thu mới và sinh tự động danh sách phiếu thu cho toàn bộ hộ',
  })
  create(
    @Body() dto: CreateCampaignDto,
    @CurrentUser('id') createdById: number,
  ) {
    return this.campaignsService.create(dto, createdById);
  }

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách các đợt thu kèm số liệu tổng hợp',
  })
  findAll(@Query() query: QueryCampaignDto) {
    return this.campaignsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết đợt thu kèm thống kê thu phí' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.campaignsService.findOne(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa đợt thu (chỉ cho phép khi chưa có hộ nào đóng)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.campaignsService.remove(id);
  }
}
