import { Controller, Get, Param, ParseIntPipe, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { StatisticsService } from './statistics.service';

@ApiTags('Statistics')
@ApiBearerAuth()
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Lấy số liệu tổng quan dân cư và tài chính cho Dashboard',
  })
  getOverview() {
    return this.statisticsService.getOverview();
  }

  @Get('campaigns/:campaignId')
  @ApiOperation({
    summary: 'Thống kê tiến độ thu và danh sách hộ chưa nộp của một đợt thu',
  })
  getCampaignStatistics(@Param('campaignId', ParseIntPipe) campaignId: number) {
    return this.statisticsService.getCampaignStatistics(campaignId);
  }

  @Get('voluntary-summary')
  @ApiOperation({
    summary: 'Tổng hợp kết quả các đợt đóng góp quỹ tự nguyện',
  })
  getVoluntarySummary() {
    return this.statisticsService.getVoluntarySummary();
  }

  @Get('campaigns/:campaignId/export')
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({ summary: 'Xuất bảng kê thu phí ra file Excel (.xlsx)' })
  async exportCampaignExcel(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Res() res: Response,
  ) {
    const { buffer, filename } =
      await this.statisticsService.exportCampaignExcel(campaignId);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
