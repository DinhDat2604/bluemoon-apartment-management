import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CollectionsService } from './collections.service';
import { PayBatchDto } from './dto/pay-batch.dto';
import { PaySingleRecordDto } from './dto/pay-single-record.dto';
import { QueryCampaignRecordsDto } from './dto/query-campaign-records.dto';
import { UpdateAmountDueDto } from './dto/update-amount-due.dto';

@ApiTags('Collections')
@ApiBearerAuth()
@Controller()
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Get('campaigns/:campaignId/records')
  @ApiOperation({
    summary: 'Lấy danh sách công nợ của các hộ gia đình trong đợt thu',
  })
  getCampaignRecords(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Query() query: QueryCampaignRecordsDto,
  ) {
    return this.collectionsService.getCampaignRecords(campaignId, query);
  }

  @Get('campaigns/:campaignId/bill-template')
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({
    summary: 'Tải file Excel mẫu nhập công nợ thu hộ cho đợt thu',
  })
  async exportBillTemplate(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Res() res: Response,
  ) {
    const { buffer, filename } =
      await this.collectionsService.exportBillTemplate(campaignId);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Post('campaigns/:campaignId/import-bills')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Import file Excel (.xlsx) cập nhật số tiền thu hộ hàng loạt',
  })
  importBills(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') userId: number,
  ) {
    return this.collectionsService.importBills(campaignId, file, userId);
  }

  @Post('records/pay-batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Thu gộp nhiều khoản cùng lúc cho một hộ gia đình',
  })
  payBatch(
    @Body() dto: PayBatchDto,
    @CurrentUser('id') collectorId: number,
  ) {
    return this.collectionsService.payBatch(dto, collectorId);
  }

  @Post('records/:recordId/pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xác nhận thu tiền cho 1 khoản thu' })
  paySingle(
    @Param('recordId', ParseIntPipe) recordId: number,
    @Body() dto: PaySingleRecordDto,
    @CurrentUser('id') collectorId: number,
  ) {
    return this.collectionsService.paySingle(recordId, dto, collectorId);
  }

  @Patch('records/:recordId/amount-due')
  @Roles(Role.ADMIN_BQT)
  @ApiOperation({
    summary: 'Cập nhật số tiền phải đóng và diễn giải cho phiếu thu chưa đóng',
  })
  updateAmountDue(
    @Param('recordId', ParseIntPipe) recordId: number,
    @Body() dto: UpdateAmountDueDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.collectionsService.updateAmountDue(recordId, dto, userId);
  }

  @Get('records/:recordId/receipt')
  @ApiOperation({ summary: 'Xuất dữ liệu biên lai thu tiền' })
  getReceipt(@Param('recordId', ParseIntPipe) recordId: number) {
    return this.collectionsService.getReceipt(recordId);
  }

  @Get('households/:householdId/payment-history')
  @ApiOperation({
    summary: 'Xem lịch sử các khoản đã thanh toán của một hộ gia đình',
  })
  getHouseholdPaymentHistory(
    @Param('householdId', ParseIntPipe) householdId: number,
  ) {
    return this.collectionsService.getHouseholdPaymentHistory(householdId);
  }
}
