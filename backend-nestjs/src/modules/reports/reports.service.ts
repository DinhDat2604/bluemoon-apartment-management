import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { InvoiceStatus } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  QueryReportPeriodDto,
  QueryReportYearDto,
} from './dto/query-report.dto';

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const CURRENCY_NUM_FMT = '#,##0';
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin' },
  left: { style: 'thin' },
  bottom: { style: 'thin' },
  right: { style: 'thin' },
};

export interface RoomRevenueRow {
  invoiceId: number;
  invoiceCode: string;
  roomId: number;
  roomCode: string;
  address: string;
  floor: number;
  primaryTenantName: string | null;
  roomPrice: number;
  electricTotal: number;
  waterTotal: number;
  fixedFeeTotal: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  status: InvoiceStatus;
}

export interface TenantRevenueRow {
  invoiceId: number;
  invoiceCode: string;
  roomId: number;
  tenantId: number;
  fullName: string;
  cccd: string;
  phone: string;
  roomCode: string;
  occupantsCount: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  status: InvoiceStatus;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private resolvePeriod(query: QueryReportPeriodDto) {
    const now = new Date();
    return {
      month: query.month ?? now.getMonth() + 1,
      year: query.year ?? now.getFullYear(),
    };
  }

  private resolveYear(query: QueryReportYearDto) {
    return query.year ?? new Date().getFullYear();
  }

  private formatStatusLabel(status: InvoiceStatus): string {
    return status === InvoiceStatus.DA_THANH_TOAN
      ? 'Đã thanh toán'
      : 'Chưa thanh toán';
  }

  private formatExportTimestamp(): string {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  /**
   * Thống kê tổng quan doanh thu dự kiến, thực thu và công nợ theo kỳ tháng/năm.
   */
  async getOverview(query: QueryReportPeriodDto) {
    const { month, year } = this.resolvePeriod(query);

    const grouped = await this.prisma.invoice.groupBy({
      by: ['status'],
      where: { month, year },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });

    let actualRevenue = 0;
    let debtAmount = 0;
    let paidCount = 0;
    let unpaidCount = 0;

    for (const row of grouped) {
      const amount = Number(row._sum.totalAmount ?? 0);
      if (row.status === InvoiceStatus.DA_THANH_TOAN) {
        actualRevenue += amount;
        paidCount += row._count._all;
      } else {
        debtAmount += amount;
        unpaidCount += row._count._all;
      }
    }

    return {
      month,
      year,
      expectedRevenue: actualRevenue + debtAmount,
      actualRevenue,
      debtAmount,
      totalInvoices: paidCount + unpaidCount,
      paidCount,
      unpaidCount,
    };
  }

  /**
   * Dữ liệu biểu đồ doanh thu 12 tháng trong năm bằng 1 truy vấn groupBy tối ưu.
   */
  async getMonthlyChart(query: QueryReportYearDto) {
    const year = this.resolveYear(query);

    const grouped = await this.prisma.invoice.groupBy({
      by: ['month', 'status'],
      where: { year },
      _sum: { totalAmount: true },
    });

    const monthlyMap = new Map<
      number,
      { actualRevenue: number; debtAmount: number }
    >();
    for (let m = 1; m <= 12; m += 1) {
      monthlyMap.set(m, { actualRevenue: 0, debtAmount: 0 });
    }

    for (const row of grouped) {
      const bucket = monthlyMap.get(row.month);
      if (!bucket) continue;
      const amount = Number(row._sum.totalAmount ?? 0);
      if (row.status === InvoiceStatus.DA_THANH_TOAN) {
        bucket.actualRevenue += amount;
      } else {
        bucket.debtAmount += amount;
      }
    }

    return Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      const bucket = monthlyMap.get(month)!;
      return {
        month,
        label: `Tháng ${month}`,
        expectedRevenue: bucket.actualRevenue + bucket.debtAmount,
        actualRevenue: bucket.actualRevenue,
        debtAmount: bucket.debtAmount,
      };
    });
  }

  /**
   * Danh sách hóa đơn chưa thanh toán kèm số ngày quá hạn và thông tin liên hệ khách thuê.
   */
  async getOverdueList() {
    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: { status: InvoiceStatus.CHUA_THANH_TOAN },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      include: {
        room: {
          select: {
            id: true,
            roomCode: true,
            address: true,
            floor: true,
            basePrice: true,
            status: true,
            tenants: {
              where: { isActive: true },
              orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                fullName: true,
                cccd: true,
                phone: true,
                backupPhone: true,
                isPrimary: true,
                startDate: true,
              },
            },
          },
        },
      },
    });

    const nowMs = Date.now();
    const items = unpaidInvoices
      .map((invoice) => {
        const overdueDays = Math.max(
          0,
          Math.floor((nowMs - new Date(invoice.dueDate).getTime()) / MS_PER_DAY),
        );
        const { tenants, ...roomInfo } = invoice.room;

        return {
          id: invoice.id,
          invoiceCode: invoice.invoiceCode,
          roomId: invoice.roomId,
          month: invoice.month,
          year: invoice.year,
          roomPrice: Number(invoice.roomPrice),
          electricOld: invoice.electricOld,
          electricNew: invoice.electricNew,
          electricUsage: invoice.electricUsage,
          electricUnitPrice: Number(invoice.electricUnitPrice),
          electricTotal: Number(invoice.electricTotal),
          waterOld: invoice.waterOld,
          waterNew: invoice.waterNew,
          waterUsage: invoice.waterUsage,
          waterUnitPrice: Number(invoice.waterUnitPrice),
          waterTotal: Number(invoice.waterTotal),
          fixedFeeTotal: Number(invoice.fixedFeeTotal),
          totalAmount: Number(invoice.totalAmount),
          dueDate: invoice.dueDate,
          status: invoice.status,
          createdAt: invoice.createdAt,
          overdueDays,
          isOverdue: overdueDays > 0,
          room: {
            ...roomInfo,
            basePrice: Number(roomInfo.basePrice),
          },
          tenants,
          primaryTenant: tenants[0] ?? null,
        };
      })
      .sort((a, b) => {
        if (b.overdueDays !== a.overdueDays) {
          return b.overdueDays - a.overdueDays;
        }
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });

    let overdueCount = 0;
    let totalDebtAmount = 0;
    for (const item of items) {
      if (item.isOverdue) overdueCount += 1;
      totalDebtAmount += item.totalAmount;
    }

    return {
      totalUnpaid: items.length,
      overdueCount,
      totalDebtAmount,
      items,
    };
  }

  /**
   * Tổng hợp doanh thu chi tiết theo Phòng và theo Người thuê chính trong kỳ.
   */
  async getBreakdown(query: QueryReportPeriodDto) {
    const { month, year } = this.resolvePeriod(query);

    const invoices = await this.prisma.invoice.findMany({
      where: { month, year },
      orderBy: [{ room: { floor: 'asc' } }, { room: { roomCode: 'asc' } }],
      include: {
        room: {
          select: {
            id: true,
            roomCode: true,
            address: true,
            floor: true,
            tenants: {
              where: { isActive: true },
              orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                fullName: true,
                cccd: true,
                phone: true,
                isPrimary: true,
              },
            },
          },
        },
      },
    });

    const byRoom: RoomRevenueRow[] = [];
    const byTenant: TenantRevenueRow[] = [];

    let expectedRevenue = 0;
    let actualRevenue = 0;
    let debtAmount = 0;

    for (const invoice of invoices) {
      const totalAmount = Number(invoice.totalAmount);
      const isPaid = invoice.status === InvoiceStatus.DA_THANH_TOAN;
      const paidAmount = isPaid ? totalAmount : 0;
      const rowDebt = isPaid ? 0 : totalAmount;

      expectedRevenue += totalAmount;
      actualRevenue += paidAmount;
      debtAmount += rowDebt;

      const activeTenants = invoice.room.tenants;
      const primaryTenant =
        activeTenants.find((t) => t.isPrimary) ?? null;

      byRoom.push({
        invoiceId: invoice.id,
        invoiceCode: invoice.invoiceCode,
        roomId: invoice.room.id,
        roomCode: invoice.room.roomCode,
        address: invoice.room.address,
        floor: invoice.room.floor,
        primaryTenantName: primaryTenant?.fullName ?? null,
        roomPrice: Number(invoice.roomPrice),
        electricTotal: Number(invoice.electricTotal),
        waterTotal: Number(invoice.waterTotal),
        fixedFeeTotal: Number(invoice.fixedFeeTotal),
        totalAmount,
        paidAmount,
        debtAmount: rowDebt,
        status: invoice.status,
      });

      // Chỉ tổng hợp theo Người thuê chính (isPrimary: true) để không cộng trùng người ở cùng
      if (primaryTenant) {
        byTenant.push({
          invoiceId: invoice.id,
          invoiceCode: invoice.invoiceCode,
          roomId: invoice.room.id,
          tenantId: primaryTenant.id,
          fullName: primaryTenant.fullName,
          cccd: primaryTenant.cccd,
          phone: primaryTenant.phone,
          roomCode: invoice.room.roomCode,
          occupantsCount: activeTenants.length,
          totalAmount,
          paidAmount,
          debtAmount: rowDebt,
          status: invoice.status,
        });
      }
    }

    return {
      month,
      year,
      summary: {
        roomCount: byRoom.length,
        tenantCount: byTenant.length,
        expectedRevenue,
        actualRevenue,
        debtAmount,
      },
      byRoom,
      byTenant,
    };
  }

  private applySheetHeaderBanner(
    worksheet: ExcelJS.Worksheet,
    lastColLetter: string,
    title: string,
    subtitle: string,
    headers: string[],
  ) {
    worksheet.mergeCells(`A1:${lastColLetter}1`);
    const titleCell = worksheet.getCell('A1');
    titleCell.value = title;
    titleCell.font = { size: 14, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 28;

    worksheet.mergeCells(`A2:${lastColLetter}2`);
    const subCell = worksheet.getCell('A2');
    subCell.value = subtitle;
    subCell.font = { size: 10, italic: true, color: { argb: 'FF475569' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    const headerRow = worksheet.getRow(4);
    headerRow.values = headers;
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
      };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = THIN_BORDER;
    });
  }

  private styleRowCells(
    row: ExcelJS.Row,
    currencyCols: number[],
    centerCols: number[],
    isTotalRow = false,
  ) {
    row.height = isTotalRow ? 24 : 22;
    row.eachCell((cell, colNumber) => {
      const isCurrency = currencyCols.includes(colNumber);
      const isCenter = centerCols.includes(colNumber);
      cell.alignment = {
        horizontal: isCurrency ? 'right' : isCenter ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = THIN_BORDER;
      if (isCurrency) {
        cell.numFmt = CURRENCY_NUM_FMT;
      }
      if (isTotalRow) {
        cell.font = { bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' },
        };
      }
    });
  }

  /**
   * Xuất báo cáo doanh thu Excel 2 Sheet (Theo phòng & Theo khách thuê chính).
   */
  async exportMonthlyExcel(query: QueryReportPeriodDto): Promise<{
    buffer: Buffer;
    month: number;
    year: number;
  }> {
    const breakdown = await this.getBreakdown(query);
    const { month, year, summary, byRoom, byTenant } = breakdown;
    const monthLabel = `${String(month).padStart(2, '0')}/${year}`;
    const exportedAt = this.formatExportTimestamp();

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BlueMoon Motel Admin';
    workbook.created = new Date();

    // Sheet 1: Doanh thu theo phong
    const roomSheet = workbook.addWorksheet('Doanh thu theo phong');
    this.applySheetHeaderBanner(
      roomSheet,
      'M',
      `BÁO CÁO TỔNG HỢP DOANH THU THEO PHÒNG - THÁNG ${monthLabel}`,
      `Tổng dự kiến: ${summary.expectedRevenue.toLocaleString('vi-VN')} đ | Thực thu: ${summary.actualRevenue.toLocaleString('vi-VN')} đ | Còn nợ: ${summary.debtAmount.toLocaleString('vi-VN')} đ | Ngày xuất: ${exportedAt}`,
      [
        'STT',
        'Mã phòng',
        'Địa chỉ cơ sở',
        'Tầng',
        'Người thuê chính',
        'Tiền phòng (đ)',
        'Tiền điện (đ)',
        'Tiền nước (đ)',
        'Phí cố định (đ)',
        'Tổng hóa đơn (đ)',
        'Đã thu (đ)',
        'Còn nợ (đ)',
        'Trạng thái',
      ],
    );

    let sumRoomPrice = 0;
    let sumElectric = 0;
    let sumWater = 0;
    let sumFixed = 0;

    byRoom.forEach((item, index) => {
      sumRoomPrice += item.roomPrice;
      sumElectric += item.electricTotal;
      sumWater += item.waterTotal;
      sumFixed += item.fixedFeeTotal;

      const row = roomSheet.getRow(5 + index);
      row.values = [
        index + 1,
        item.roomCode,
        item.address,
        item.floor,
        item.primaryTenantName ?? '-',
        item.roomPrice,
        item.electricTotal,
        item.waterTotal,
        item.fixedFeeTotal,
        item.totalAmount,
        item.paidAmount,
        item.debtAmount,
        this.formatStatusLabel(item.status),
      ];
      this.styleRowCells(row, [6, 7, 8, 9, 10, 11, 12], [1, 2, 4, 13]);
    });

    const roomTotalRow = roomSheet.getRow(5 + byRoom.length);
    roomTotalRow.values = [
      '',
      'TỔNG CỘNG',
      `${byRoom.length} phòng`,
      '',
      '',
      sumRoomPrice,
      sumElectric,
      sumWater,
      sumFixed,
      summary.expectedRevenue,
      summary.actualRevenue,
      summary.debtAmount,
      '',
    ];
    this.styleRowCells(roomTotalRow, [6, 7, 8, 9, 10, 11, 12], [1, 2, 4, 13], true);

    roomSheet.columns = [
      { width: 7 },
      { width: 13 },
      { width: 28 },
      { width: 8 },
      { width: 24 },
      { width: 16 },
      { width: 16 },
      { width: 16 },
      { width: 16 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
    ];

    // Sheet 2: Doanh thu theo khach thue
    const tenantSheet = workbook.addWorksheet('Doanh thu theo khach thue');
    this.applySheetHeaderBanner(
      tenantSheet,
      'J',
      `BÁO CÁO TỔNG HỢP DOANH THU THEO KHÁCH THUÊ CHÍNH - THÁNG ${monthLabel}`,
      `Số khách thuê chính: ${byTenant.length} | Tổng phải thu: ${summary.expectedRevenue.toLocaleString('vi-VN')} đ | Thực thu: ${summary.actualRevenue.toLocaleString('vi-VN')} đ | Ngày xuất: ${exportedAt}`,
      [
        'STT',
        'Họ và tên',
        'CCCD',
        'Số điện thoại',
        'Mã phòng',
        'Số người ở',
        'Tổng hóa đơn (đ)',
        'Đã thu (đ)',
        'Còn nợ (đ)',
        'Trạng thái',
      ],
    );

    let sumOccupants = 0;
    let sumTenantTotal = 0;
    let sumTenantPaid = 0;
    let sumTenantDebt = 0;

    byTenant.forEach((item, index) => {
      sumOccupants += item.occupantsCount;
      sumTenantTotal += item.totalAmount;
      sumTenantPaid += item.paidAmount;
      sumTenantDebt += item.debtAmount;

      const row = tenantSheet.getRow(5 + index);
      row.values = [
        index + 1,
        item.fullName,
        item.cccd,
        item.phone,
        item.roomCode,
        item.occupantsCount,
        item.totalAmount,
        item.paidAmount,
        item.debtAmount,
        this.formatStatusLabel(item.status),
      ];
      this.styleRowCells(row, [7, 8, 9], [1, 3, 4, 5, 6, 10]);
    });

    const tenantTotalRow = tenantSheet.getRow(5 + byTenant.length);
    tenantTotalRow.values = [
      '',
      'TỔNG CỘNG',
      '',
      '',
      `${byTenant.length} hợp đồng`,
      sumOccupants,
      sumTenantTotal,
      sumTenantPaid,
      sumTenantDebt,
      '',
    ];
    this.styleRowCells(tenantTotalRow, [7, 8, 9], [1, 3, 4, 5, 6, 10], true);

    tenantSheet.columns = [
      { width: 7 },
      { width: 26 },
      { width: 18 },
      { width: 16 },
      { width: 14 },
      { width: 13 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      month,
      year,
    };
  }
}
