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

export interface ApartmentRevenueRow {
  invoiceId: number;
  invoiceCode: string;
  apartmentId: number;
  apartmentCode: string;
  floor: number;
  areaSnapshot: number;
  householdCode: string | null;
  headName: string | null;
  managementFee: number;
  electricTotal: number;
  waterTotal: number;
  fixedFeeTotal: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  status: InvoiceStatus;
}

export interface HouseholdRevenueRow {
  invoiceId: number;
  invoiceCode: string;
  apartmentId: number;
  apartmentCode: string;
  householdId: number;
  householdCode: string;
  headName: string;
  cccd: string | null;
  phone: string;
  residentsCount: number;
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

  async getOverdueList() {
    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: { status: InvoiceStatus.CHUA_THANH_TOAN },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      include: {
        apartment: {
          select: {
            id: true,
            apartmentCode: true,
            floor: true,
            area: true,
            status: true,
          },
        },
        household: {
          select: {
            id: true,
            householdCode: true,
            headName: true,
            phone: true,
            type: true,
            residents: {
              where: { isActive: true },
              orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                fullName: true,
                cccd: true,
                phone: true,
                backupPhone: true,
                isHead: true,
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
        const residents = invoice.household?.residents ?? [];
        const headResident = residents[0] ?? null;
        const headName =
          headResident?.fullName ?? invoice.household?.headName ?? null;
        const phone =
          headResident?.phone ?? invoice.household?.phone ?? null;

        return {
          id: invoice.id,
          invoiceCode: invoice.invoiceCode,
          apartmentId: invoice.apartmentId,
          householdId: invoice.householdId,
          month: invoice.month,
          year: invoice.year,
          managementFee: Number(invoice.managementFee),
          areaSnapshot: Number(invoice.areaSnapshot),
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
          headName,
          phone,
          apartment: {
            ...invoice.apartment,
            area: Number(invoice.apartment.area),
          },
          household: invoice.household
            ? {
                id: invoice.household.id,
                householdCode: invoice.household.householdCode,
                headName: invoice.household.headName,
                phone: invoice.household.phone,
                type: invoice.household.type,
              }
            : null,
          residents,
          headResident,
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

  async getBreakdown(query: QueryReportPeriodDto) {
    const { month, year } = this.resolvePeriod(query);

    const invoices = await this.prisma.invoice.findMany({
      where: { month, year },
      orderBy: [
        { apartment: { floor: 'asc' } },
        { apartment: { apartmentCode: 'asc' } },
      ],
      include: {
        apartment: {
          select: {
            id: true,
            apartmentCode: true,
            floor: true,
            area: true,
          },
        },
        household: {
          select: {
            id: true,
            householdCode: true,
            headName: true,
            phone: true,
            residents: {
              where: { isActive: true },
              orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
              select: {
                id: true,
                fullName: true,
                cccd: true,
                phone: true,
                isHead: true,
              },
            },
          },
        },
      },
    });

    const byApartment: ApartmentRevenueRow[] = [];
    const byHousehold: HouseholdRevenueRow[] = [];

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

      const household = invoice.household;
      const activeResidents = household?.residents ?? [];
      const headResident = activeResidents.find((r) => r.isHead) ?? null;
      const displayHeadName =
        headResident?.fullName ?? household?.headName ?? null;

      byApartment.push({
        invoiceId: invoice.id,
        invoiceCode: invoice.invoiceCode,
        apartmentId: invoice.apartment.id,
        apartmentCode: invoice.apartment.apartmentCode,
        floor: invoice.apartment.floor,
        areaSnapshot: Number(invoice.areaSnapshot),
        householdCode: household?.householdCode ?? null,
        headName: displayHeadName,
        managementFee: Number(invoice.managementFee),
        electricTotal: Number(invoice.electricTotal),
        waterTotal: Number(invoice.waterTotal),
        fixedFeeTotal: Number(invoice.fixedFeeTotal),
        totalAmount,
        paidAmount,
        debtAmount: rowDebt,
        status: invoice.status,
      });

      if (household) {
        byHousehold.push({
          invoiceId: invoice.id,
          invoiceCode: invoice.invoiceCode,
          apartmentId: invoice.apartment.id,
          apartmentCode: invoice.apartment.apartmentCode,
          householdId: household.id,
          householdCode: household.householdCode,
          headName: displayHeadName ?? household.headName,
          cccd: headResident?.cccd ?? null,
          phone: headResident?.phone ?? household.phone,
          residentsCount: activeResidents.length,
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
        apartmentCount: byApartment.length,
        householdCount: byHousehold.length,
        expectedRevenue,
        actualRevenue,
        debtAmount,
      },
      byApartment,
      byHousehold,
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

  async exportMonthlyExcel(query: QueryReportPeriodDto): Promise<{
    buffer: Buffer;
    month: number;
    year: number;
  }> {
    const breakdown = await this.getBreakdown(query);
    const { month, year, summary, byApartment, byHousehold } = breakdown;
    const monthLabel = `${String(month).padStart(2, '0')}/${year}`;
    const exportedAt = this.formatExportTimestamp();

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BlueMoon Condominium Admin';
    workbook.created = new Date();

    // Sheet 1: Doanh thu theo can ho
    const aptSheet = workbook.addWorksheet('Doanh thu theo can ho');
    this.applySheetHeaderBanner(
      aptSheet,
      'M',
      `BÁO CÁO TỔNG HỢP DOANH THU THEO CĂN HỘ - THÁNG ${monthLabel}`,
      `Tổng dự kiến: ${summary.expectedRevenue.toLocaleString('vi-VN')} đ | Thực thu: ${summary.actualRevenue.toLocaleString('vi-VN')} đ | Còn nợ: ${summary.debtAmount.toLocaleString('vi-VN')} đ | Ngày xuất: ${exportedAt}`,
      [
        'STT',
        'Mã căn hộ',
        'Tầng',
        'Diện tích (m²)',
        'Chủ hộ',
        'Phí quản lý (đ)',
        'Tiền điện (đ)',
        'Tiền nước (đ)',
        'Phí dịch vụ & khác (đ)',
        'Tổng hóa đơn (đ)',
        'Đã thu (đ)',
        'Còn nợ (đ)',
        'Trạng thái',
      ],
    );

    let sumManagement = 0;
    let sumElectric = 0;
    let sumWater = 0;
    let sumFixed = 0;

    byApartment.forEach((item, index) => {
      sumManagement += item.managementFee;
      sumElectric += item.electricTotal;
      sumWater += item.waterTotal;
      sumFixed += item.fixedFeeTotal;

      const row = aptSheet.getRow(5 + index);
      row.values = [
        index + 1,
        item.apartmentCode,
        item.floor,
        item.areaSnapshot,
        item.headName ?? '-',
        item.managementFee,
        item.electricTotal,
        item.waterTotal,
        item.fixedFeeTotal,
        item.totalAmount,
        item.paidAmount,
        item.debtAmount,
        this.formatStatusLabel(item.status),
      ];
      this.styleRowCells(row, [6, 7, 8, 9, 10, 11, 12], [1, 2, 3, 4, 13]);
    });

    const aptTotalRow = aptSheet.getRow(5 + byApartment.length);
    aptTotalRow.values = [
      '',
      'TỔNG CỘNG',
      `${byApartment.length} căn hộ`,
      '',
      '',
      sumManagement,
      sumElectric,
      sumWater,
      sumFixed,
      summary.expectedRevenue,
      summary.actualRevenue,
      summary.debtAmount,
      '',
    ];
    this.styleRowCells(aptTotalRow, [6, 7, 8, 9, 10, 11, 12], [1, 2, 3, 4, 13], true);

    aptSheet.columns = [
      { width: 7 },
      { width: 14 },
      { width: 10 },
      { width: 15 },
      { width: 24 },
      { width: 16 },
      { width: 16 },
      { width: 16 },
      { width: 20 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
    ];

    // Sheet 2: Doanh thu theo ho gia dinh
    const hhSheet = workbook.addWorksheet('Doanh thu theo ho gia dinh');
    this.applySheetHeaderBanner(
      hhSheet,
      'K',
      `BÁO CÁO TỔNG HỢP DOANH THU THEO HỘ GIA ĐÌNH - THÁNG ${monthLabel}`,
      `Số hộ gia đình: ${byHousehold.length} | Tổng phải thu: ${summary.expectedRevenue.toLocaleString('vi-VN')} đ | Thực thu: ${summary.actualRevenue.toLocaleString('vi-VN')} đ | Ngày xuất: ${exportedAt}`,
      [
        'STT',
        'Mã hộ',
        'Chủ hộ',
        'CCCD',
        'Số điện thoại',
        'Căn hộ',
        'Số nhân khẩu',
        'Tổng hóa đơn (đ)',
        'Đã thu (đ)',
        'Còn nợ (đ)',
        'Trạng thái',
      ],
    );

    let sumResidents = 0;
    let sumHhTotal = 0;
    let sumHhPaid = 0;
    let sumHhDebt = 0;

    byHousehold.forEach((item, index) => {
      sumResidents += item.residentsCount;
      sumHhTotal += item.totalAmount;
      sumHhPaid += item.paidAmount;
      sumHhDebt += item.debtAmount;

      const row = hhSheet.getRow(5 + index);
      row.values = [
        index + 1,
        item.householdCode,
        item.headName,
        item.cccd ?? '-',
        item.phone,
        item.apartmentCode,
        item.residentsCount,
        item.totalAmount,
        item.paidAmount,
        item.debtAmount,
        this.formatStatusLabel(item.status),
      ];
      this.styleRowCells(row, [8, 9, 10], [1, 2, 4, 5, 6, 7, 11]);
    });

    const hhTotalRow = hhSheet.getRow(5 + byHousehold.length);
    hhTotalRow.values = [
      '',
      'TỔNG CỘNG',
      `${byHousehold.length} hộ`,
      '',
      '',
      '',
      sumResidents,
      sumHhTotal,
      sumHhPaid,
      sumHhDebt,
      '',
    ];
    this.styleRowCells(hhTotalRow, [8, 9, 10], [1, 2, 4, 5, 6, 7, 11], true);

    hhSheet.columns = [
      { width: 7 },
      { width: 14 },
      { width: 24 },
      { width: 18 },
      { width: 16 },
      { width: 13 },
      { width: 14 },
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
