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
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { QueryCampaignDto } from './dto/query-campaign.dto';

@ApiTags('Campaigns')
@ApiBearerAuth()
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Roles(Role.ADMIN_BQT)
  @Post()
  @ApiOperation({
    summary:
      'Tạo đợt thu mới và sinh tự động danh sách phiếu thu cho toàn bộ hộ (chỉ ADMIN_BQT)',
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

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa đợt thu (chỉ ADMIN_BQT, khi chưa có hộ nào đóng)',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.campaignsService.remove(id, userId);
  }
}
