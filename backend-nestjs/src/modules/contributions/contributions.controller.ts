import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ContributionsService } from './contributions.service';
import { CreateContributionBatchDto } from './dto/create-contribution-batch.dto';
import { CreateContributionCampaignDto } from './dto/create-contribution-campaign.dto';
import { CreateContributionRecordDto } from './dto/create-contribution-record.dto';
import { QueryCampaignDetailDto } from './dto/query-campaign-detail.dto';
import { QueryContributionCampaignDto } from './dto/query-contribution-campaign.dto';
import { UpdateContributionCampaignDto } from './dto/update-contribution-campaign.dto';
import { UpdateContributionRecordDto } from './dto/update-contribution-record.dto';

@ApiTags('Contributions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Get('campaigns')
  @ApiOperation({
    summary:
      'Lấy danh sách các đợt vận động quỹ tự nguyện (kèm tổng tiền, số lượt và số hộ tham gia)',
  })
  findAllCampaigns(@Query() query: QueryContributionCampaignDto) {
    return this.contributionsService.findAllCampaigns(query);
  }

  @Get('campaigns/:id/export')
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({
    summary:
      'Xuất bảng tổng hợp công khai đóng góp quỹ tự nguyện (.xlsx) cho Tổ dân phố',
  })
  async exportCampaignExcel(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryCampaignDetailDto,
    @Res() res: Response,
  ) {
    const buffer = await this.contributionsService.exportCampaignExcel(id, query);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="dong-gop-cong-khai.xlsx"',
    );
    return res.send(buffer);
  }

  @Get('campaigns/:id')
  @ApiOperation({
    summary:
      'Xem chi tiết đợt quỹ kèm danh sách lượt đóng góp (lọc keyword, paymentMethod) và thống kê tổng hợp',
  })
  findOneCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryCampaignDetailDto,
  ) {
    return this.contributionsService.findOneCampaign(id, query);
  }

  @Post('campaigns')
  @ApiOperation({ summary: 'Tạo đợt vận động quyên góp tự nguyện mới' })
  createCampaign(
    @Body() dto: CreateContributionCampaignDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.createCampaign(dto, userId);
  }

  @Patch('campaigns/:id')
  @ApiOperation({
    summary: 'Cập nhật thông tin hoặc đóng/mở đợt vận động quỹ (DANG_MO | DA_DONG)',
  })
  updateCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateContributionCampaignDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.updateCampaign(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete('campaigns/:id')
  @ApiOperation({
    summary:
      'Xóa đợt vận động quỹ (chỉ ADMIN_BQT, chặn xóa nếu đã có lượt đóng góp)',
  })
  removeCampaign(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.removeCampaign(id, userId);
  }

  @Post('campaigns/:campaignId/records/batch')
  @ApiOperation({
    summary: 'Thêm nhanh nhiều lượt đóng góp cùng lúc vào đợt quỹ đang mở',
  })
  addRecordsBatch(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Body() dto: CreateContributionBatchDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.addRecordsBatch(campaignId, dto, userId);
  }

  @Post('campaigns/:campaignId/records')
  @ApiOperation({
    summary:
      'Thêm 1 lượt đóng góp vào đợt quỹ đang mở (tự động snapshot từ Resident/Household/Apartment)',
  })
  addRecord(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Body() dto: CreateContributionRecordDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.addRecord(campaignId, dto, userId);
  }

  @Patch('records/:id')
  @ApiOperation({
    summary: 'Cập nhật lượt đóng góp nhập nhầm khi đợt quỹ đang mở',
  })
  updateRecord(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateContributionRecordDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.updateRecord(id, dto, userId);
  }

  @Delete('records/:id')
  @ApiOperation({
    summary: 'Xóa lượt đóng góp nhập nhầm khi đợt quỹ đang mở',
  })
  removeRecord(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.contributionsService.removeRecord(id, userId);
  }
}
