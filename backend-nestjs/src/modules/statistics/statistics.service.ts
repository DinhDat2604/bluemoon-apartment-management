import { Injectable, NotFoundException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  FeeType,
  PaymentStatus,
  ResidentStatus,
  VehicleType,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  private formatDateDDMMYYYY(date: Date): string {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  async getOverview() {
    const now = new Date();
    const cutoffDate15Days = new Date(now);
    cutoffDate15Days.setDate(cutoffDate15Days.getDate() + 15);
    cutoffDate15Days.setHours(23, 59, 59, 999);

    const [
      residentGroups,
      totalHouseholds,
      mandatoryCollectedAgg,
      mandatoryPendingAgg,
      voluntaryCollectedAgg,
      vehicleGroups,
      parkingCollectedAgg,
      utilityCollectedAgg,
      parkingDebtAgg,
      utilityDebtAgg,
      overdueDebtAgg,
      rawRecentCampaigns,
      expiringTempResidents,
    ] = await this.prisma.$transaction([
      this.prisma.resident.groupBy({
        by: ['status'],
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.household.count(),
      this.prisma.feeRecord.aggregate({
        where: {
          status: PaymentStatus.DA_DONG,
          campaign: { isMandatory: true },
        },
        _sum: { amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: PaymentStatus.CHUA_DONG,
          campaign: { isMandatory: true },
        },
        _sum: { amountDue: true, amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          campaign: { isMandatory: false },
        },
        _sum: { amountPaid: true },
      }),
      this.prisma.vehicle.groupBy({
        by: ['vehicleType'],
        where: { isActive: true },
        orderBy: { vehicleType: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: PaymentStatus.DA_DONG,
          campaign: { feeType: FeeType.PHI_GUI_XE },
        },
        _sum: { amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: PaymentStatus.DA_DONG,
          campaign: {
            feeType: {
              in: [
                FeeType.TIEN_DIEN,
                FeeType.TIEN_NUOC,
                FeeType.TIEN_INTERNET,
              ],
            },
          },
        },
        _sum: { amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: { not: PaymentStatus.DA_DONG },
          campaign: { feeType: FeeType.PHI_GUI_XE },
        },
        _sum: { amountDue: true, amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: { not: PaymentStatus.DA_DONG },
          campaign: {
            feeType: {
              in: [
                FeeType.TIEN_DIEN,
                FeeType.TIEN_NUOC,
                FeeType.TIEN_INTERNET,
              ],
            },
          },
        },
        _sum: { amountDue: true, amountPaid: true },
      }),
      this.prisma.feeRecord.aggregate({
        where: {
          status: { not: PaymentStatus.DA_DONG },
          campaign: {
            isMandatory: true,
            dueDate: { lt: now },
          },
        },
        _sum: { amountDue: true, amountPaid: true },
      }),
      this.prisma.feeCampaign.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          feeRecords: {
            select: {
              amountDue: true,
              amountPaid: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.resident.findMany({
        where: {
          status: ResidentStatus.TAM_TRU,
          tempResidenceEndDate: {
            not: null,
            lte: cutoffDate15Days,
          },
        },
        orderBy: { tempResidenceEndDate: 'asc' },
        include: {
          household: {
            select: {
              id: true,
              apartmentCode: true,
              ownerName: true,
            },
          },
        },
      }),
    ]);

    const statusCountMap: Record<ResidentStatus, number> = {
      [ResidentStatus.THUONG_TRU]: 0,
      [ResidentStatus.TAM_TRU]: 0,
      [ResidentStatus.TAM_VANG]: 0,
      [ResidentStatus.CHUYEN_DI]: 0,
    };

    for (const group of residentGroups) {
      const countValue =
        typeof group._count === 'object' && group._count !== null
          ? (group._count._all ?? 0)
          : 0;
      statusCountMap[group.status] = countValue;
    }

    const vehicleCountMap: Record<VehicleType, number> = {
      [VehicleType.XE_MAY]: 0,
      [VehicleType.O_TO]: 0,
    };

    for (const group of vehicleGroups) {
      const countValue =
        typeof group._count === 'object' && group._count !== null
          ? (group._count._all ?? 0)
          : 0;
      vehicleCountMap[group.vehicleType] = countValue;
    }

    const thuongTruCount = statusCountMap[ResidentStatus.THUONG_TRU];
    const tamTruCount = statusCountMap[ResidentStatus.TAM_TRU];
    const tamVangCount = statusCountMap[ResidentStatus.TAM_VANG];
    const chuyenDiCount = statusCountMap[ResidentStatus.CHUYEN_DI];

    const totalResidents = thuongTruCount + tamTruCount + tamVangCount;

    const totalMandatoryCollected = Number(
      mandatoryCollectedAgg._sum.amountPaid ?? 0,
    );
    const totalMandatoryPending =
      Number(mandatoryPendingAgg._sum.amountDue ?? 0) -
      Number(mandatoryPendingAgg._sum.amountPaid ?? 0);
    const totalVoluntaryCollected = Number(
      voluntaryCollectedAgg._sum.amountPaid ?? 0,
    );

    const motorbikeCount = vehicleCountMap[VehicleType.XE_MAY];
    const carCount = vehicleCountMap[VehicleType.O_TO];
    const totalActiveVehicles = motorbikeCount + carCount;
    const totalParkingCollected = Number(
      parkingCollectedAgg._sum.amountPaid ?? 0,
    );
    const totalUtilityCollected = Number(
      utilityCollectedAgg._sum.amountPaid ?? 0,
    );

    const parkingDebt =
      Number(parkingDebtAgg._sum.amountDue ?? 0) -
      Number(parkingDebtAgg._sum.amountPaid ?? 0);
    const utilityDebt =
      Number(utilityDebtAgg._sum.amountDue ?? 0) -
      Number(utilityDebtAgg._sum.amountPaid ?? 0);
    const overdueDebt =
      Number(overdueDebtAgg._sum.amountDue ?? 0) -
      Number(overdueDebtAgg._sum.amountPaid ?? 0);

    const recentCampaigns = rawRecentCampaigns.map((campaign) => {
      const { feeRecords, ...campaignInfo } = campaign;
      const totalRecordsCount = feeRecords.length;
      const paidHouseholds = feeRecords.filter(
        (r) => r.status === PaymentStatus.DA_DONG,
      ).length;
      const totalExpectedAmount = feeRecords.reduce(
        (sum, r) => sum + Number(r.amountDue),
        0,
      );
      const totalCollectedAmount = feeRecords.reduce(
        (sum, r) => sum + Number(r.amountPaid),
        0,
      );
      const enteredBillsCount = feeRecords.filter(
        (r) => Number(r.amountDue) > 0,
      ).length;

      return {
        ...campaignInfo,
        unitPrice: Number(campaignInfo.unitPrice),
        totalHouseholds: totalRecordsCount,
        paidHouseholds,
        totalExpectedAmount,
        totalCollectedAmount,
        enteredBillsCount,
        totalRecordsCount,
      };
    });

    return {
      thuongTruCount,
      tamTruCount,
      tamVangCount,
      chuyenDiCount,
      totalHouseholds,
      totalResidents,
      totalMandatoryCollected,
      totalMandatoryPending,
      totalVoluntaryCollected,
      motorbikeCount,
      carCount,
      totalActiveVehicles,
      totalParkingCollected,
      totalUtilityCollected,
      parkingDebt,
      utilityDebt,
      overdueDebt,
      recentCampaigns,
      expiringTempResidents,
    };
  }

  async getCampaignStatistics(campaignId: number) {
    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id: campaignId },
      include: {
        feeRecords: {
          orderBy: [
            { household: { floor: 'asc' } },
            { household: { apartmentCode: 'asc' } },
          ],
          include: {
            household: {
              select: {
                id: true,
                apartmentCode: true,
                floor: true,
                ownerName: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${campaignId}`);
    }

    let paidCount = 0;
    let unpaidCount = 0;
    let totalExpectedAmount = 0;
    let totalCollectedAmount = 0;

    const unpaidHouseholds: Array<{
      recordId: number;
      apartmentCode: string;
      floor: number;
      ownerName: string;
      phone: string;
      amountDue: number;
    }> = [];

    for (const record of campaign.feeRecords) {
      const amountDue = Number(record.amountDue);
      const amountPaid = Number(record.amountPaid);

      totalExpectedAmount += amountDue;
      totalCollectedAmount += amountPaid;

      if (record.status === PaymentStatus.DA_DONG) {
        paidCount += 1;
      } else {
        unpaidCount += 1;
        unpaidHouseholds.push({
          recordId: record.id,
          apartmentCode: record.household.apartmentCode,
          floor: record.household.floor,
          ownerName: record.household.ownerName,
          phone: record.household.phone,
          amountDue,
        });
      }
    }

    const totalHouseholds = campaign.feeRecords.length;
    const completionRate =
      totalHouseholds > 0
        ? Number(((paidCount / totalHouseholds) * 100).toFixed(2))
        : 0;

    return {
      id: campaign.id,
      title: campaign.title,
      feeType: campaign.feeType,
      isMandatory: campaign.isMandatory,
      unitPrice: Number(campaign.unitPrice),
      startDate: campaign.startDate,
      dueDate: campaign.dueDate,
      totalHouseholds,
      paidCount,
      unpaidCount,
      completionRate,
      totalExpectedAmount,
      totalCollectedAmount,
      unpaidHouseholds,
    };
  }

  async getVoluntarySummary() {
    const campaigns = await this.prisma.feeCampaign.findMany({
      where: { feeType: FeeType.QUY_TU_NGUYEN },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        feeRecords: {
          select: {
            amountPaid: true,
          },
        },
      },
    });

    return campaigns.map((campaign) => {
      let participatedHouseholds = 0;
      let totalCollectedAmount = 0;

      for (const record of campaign.feeRecords) {
        const paid = Number(record.amountPaid);
        if (paid > 0) {
          participatedHouseholds += 1;
        }
        totalCollectedAmount += paid;
      }

      return {
        id: campaign.id,
        title: campaign.title,
        startDate: campaign.startDate,
        dueDate: campaign.dueDate,
        totalHouseholds: campaign.feeRecords.length,
        participatedHouseholds,
        totalCollectedAmount,
      };
    });
  }

  async exportCampaignExcel(campaignId: number) {
    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        title: true,
      },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${campaignId}`);
    }

    const records = await this.prisma.feeRecord.findMany({
      where: { campaignId },
      orderBy: [
        { household: { floor: 'asc' } },
        { household: { apartmentCode: 'asc' } },
      ],
      include: {
        household: {
          select: {
            apartmentCode: true,
            floor: true,
            ownerName: true,
            areaM2: true,
          },
        },
        collector: {
          select: {
            fullName: true,
          },
        },
      },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Bảng kê thu phí');

    // Dòng 1: Tiêu đề lớn
    worksheet.mergeCells('A1:K1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'BAN QUẢN TRỊ CHUNG CƯ BLUEMOON - BẢNG KÊ THU PHÍ';
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 28;

    // Dòng 2: Tên đợt thu
    worksheet.mergeCells('A2:K2');
    const subtitleCell = worksheet.getCell('A2');
    subtitleCell.value = `Đợt thu: ${campaign.title}`;
    subtitleCell.font = { italic: true, size: 11 };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    // Dòng 4: Header 11 cột
    const headers = [
      'STT',
      'Mã căn hộ',
      'Tầng',
      'Họ tên chủ hộ',
      'Diện tích (m2)',
      'Số tiền phải đóng',
      'Số tiền thực đóng',
      'Trạng thái',
      'Ngày nộp',
      'Người thu',
      'Diễn giải / Ghi chú',
    ];
    const headerRow = worksheet.getRow(4);
    headerRow.values = headers;
    headerRow.font = { bold: true };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
    headerRow.height = 22;

    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE8EEF5' },
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    let totalAmountDue = 0;
    let totalAmountPaid = 0;

    records.forEach((record, index) => {
      const amountDue = Number(record.amountDue);
      const amountPaid = Number(record.amountPaid);
      totalAmountDue += amountDue;
      totalAmountPaid += amountPaid;

      const row = worksheet.addRow([
        index + 1,
        record.household.apartmentCode,
        record.household.floor,
        record.household.ownerName,
        Number(record.household.areaM2),
        amountDue,
        amountPaid,
        record.status === PaymentStatus.DA_DONG ? 'Đã đóng' : 'Chưa đóng',
        record.paidAt ? this.formatDateDDMMYYYY(record.paidAt) : '',
        record.collector?.fullName ?? '',
        record.note ?? '',
      ]);

      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'center' };
      row.getCell(5).alignment = { horizontal: 'right' };
      row.getCell(6).numFmt = '#,##0';
      row.getCell(7).numFmt = '#,##0';
      row.getCell(8).alignment = { horizontal: 'center' };
      row.getCell(9).alignment = { horizontal: 'center' };

      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    });

    // Dòng tổng cộng
    const totalRow = worksheet.addRow([
      'TỔNG CỘNG',
      '',
      '',
      '',
      '',
      totalAmountDue,
      totalAmountPaid,
      '',
      '',
      '',
      '',
    ]);
    worksheet.mergeCells(`A${totalRow.number}:E${totalRow.number}`);
    totalRow.font = { bold: true };
    totalRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    totalRow.getCell(6).numFmt = '#,##0';
    totalRow.getCell(7).numFmt = '#,##0';
    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    // Độ rộng cột vừa vặn
    worksheet.columns = [
      { width: 6 },
      { width: 14 },
      { width: 8 },
      { width: 24 },
      { width: 16 },
      { width: 20 },
      { width: 20 },
      { width: 14 },
      { width: 14 },
      { width: 22 },
      { width: 38 },
    ];

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      buffer,
      filename: `bang-ke-thu-phi-${campaignId}.xlsx`,
    };
  }
}
