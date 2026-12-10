import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { PrepareInvoiceDto } from './dto/prepare-invoice.dto';
import { QueryInvoicesDto } from './dto/query-invoices.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lấy danh sách hóa đơn theo kỳ (tháng/năm), trạng thái, phòng kèm thống kê tổng hợp',
  })
  findAll(@Query() query: QueryInvoicesDto) {
    return this.invoicesService.findAll(query);
  }

  @Get('prepare')
  @ApiOperation({
    summary:
      'Chuẩn bị dữ liệu lập hóa đơn (gợi ý chỉ số điện/nước cũ và lấy đơn giá hiện hành)',
  })
  prepare(@Query() query: PrepareInvoiceDto) {
    return this.invoicesService.prepare(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết hóa đơn kèm thông tin phòng và người thuê chính để xuất biên lai',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary:
      'Lập hóa đơn mới (tính tiêu thụ điện/nước, cộng phí cố định và lưu snapshot đơn giá)',
  })
  create(
    @Body() dto: CreateInvoiceDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.invoicesService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật chỉ số điện/nước hoặc hạn thanh toán khi hóa đơn chưa thanh toán',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.invoicesService.update(id, dto, userId);
  }

  @Patch(':id/pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xác nhận thu tiền hóa đơn và ghi nhận phương thức thanh toán',
  })
  pay(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayInvoiceDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.invoicesService.pay(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa hóa đơn chưa thanh toán (chỉ ADMIN_BQT)',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.invoicesService.remove(id, userId);
  }
}
