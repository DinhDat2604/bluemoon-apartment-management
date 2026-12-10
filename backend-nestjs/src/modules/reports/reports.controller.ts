import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../../../generated/prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  QueryReportPeriodDto,
  QueryReportYearDto,
} from './dto/query-report.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'Thống kê tổng quan doanh thu dự kiến, thực thu và công nợ theo kỳ tháng/năm',
  })
  getOverview(@Query() query: QueryReportPeriodDto) {
    return this.reportsService.getOverview(query);
  }

  @Get('monthly-chart')
  @ApiOperation({
    summary: 'Lấy dữ liệu biểu đồ doanh thu đủ 12 tháng trong năm',
  })
  getMonthlyChart(@Query() query: QueryReportYearDto) {
    return this.reportsService.getMonthlyChart(query);
  }

  @Get('overdue')
  @ApiOperation({
    summary:
      'Lấy danh sách hóa đơn chưa thanh toán kèm số ngày quá hạn và thông tin căn hộ / hộ gia đình',
  })
  getOverdue() {
    return this.reportsService.getOverdueList();
  }

  @Get('breakdown')
  @ApiOperation({
    summary:
      'Tổng hợp doanh thu chi tiết theo Căn hộ và theo Hộ gia đình trong kỳ',
  })
  getBreakdown(@Query() query: QueryReportPeriodDto) {
    return this.reportsService.getBreakdown(query);
  }

  @Get('export')
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({
    summary: 'Xuất báo cáo tổng hợp doanh thu Excel 2 Sheet theo tháng/năm',
  })
  async exportMonthlyReport(
    @Query() query: QueryReportPeriodDto,
    @Res() res: Response,
  ) {
    const { buffer, month, year } =
      await this.reportsService.exportMonthlyExcel(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="bao-cao-doanh-thu-${month}-${year}.xlsx"`,
    );
    return res.send(buffer);
  }
}
