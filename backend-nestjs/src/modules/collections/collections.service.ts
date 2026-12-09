import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  FeeType,
  PaymentStatus,
  Prisma,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PayBatchDto } from './dto/pay-batch.dto';
import { PaySingleRecordDto } from './dto/pay-single-record.dto';
import { QueryCampaignRecordsDto } from './dto/query-campaign-records.dto';
import { UpdateAmountDueDto } from './dto/update-amount-due.dto';

const HOUSEHOLD_RECORD_SELECT = {
  id: true,
  apartmentCode: true,
  floor: true,
  ownerName: true,
  areaM2: true,
} as const;

const COLLECTOR_SELECT = {
  id: true,
  fullName: true,
} as const;

@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private async applyRecordPayment(
    tx: Prisma.TransactionClient,
    record: {
      id: number;
      amountDue: Prisma.Decimal;
      amountPaid: Prisma.Decimal;
      status: PaymentStatus;
      campaign: {
        title: string;
        feeType: FeeType;
        isMandatory: boolean;
      };
    },
    amountPaidInput: number,
    paidAt: Date,
    collectorId: number,
  ) {
    let newAmountPaid: number;

    if (record.campaign.isMandatory) {
      if (record.status === PaymentStatus.DA_DONG) {
        throw new BadRequestException(
          `Khoản thu "${record.campaign.title}" (ID ${record.id}) đã được thanh toán trước đó`,
        );
      }

      const expectedAmount = Number(record.amountDue);
      if (amountPaidInput !== expectedAmount) {
        throw new BadRequestException(
          `Số tiền cần thu cho khoản "${record.campaign.title}" là ${expectedAmount}đ (đã nhập ${amountPaidInput}đ)`,
        );
      }

      newAmountPaid = amountPaidInput;
    } else {
      newAmountPaid = Number(record.amountPaid) + amountPaidInput;
    }

    return tx.feeRecord.update({
      where: { id: record.id },
      data: {
        amountPaid: newAmountPaid,
        status: PaymentStatus.DA_DONG,
        paidAt,
        collectorId,
      },
      include: {
        household: {
          select: HOUSEHOLD_RECORD_SELECT,
        },
        campaign: {
          select: {
            id: true,
            title: true,
            feeType: true,
            isMandatory: true,
          },
        },
        collector: {
          select: COLLECTOR_SELECT,
        },
      },
    });
  }

  async getCampaignRecords(
    campaignId: number,
    query: QueryCampaignRecordsDto,
  ) {
    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${campaignId}`);
    }

    const where: Prisma.FeeRecordWhereInput = { campaignId };

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.household = {
        OR: [
          { apartmentCode: { contains: keyword } },
          { ownerName: { contains: keyword } },
        ],
      };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.feeRecord.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [
          { household: { floor: 'asc' } },
          { household: { apartmentCode: 'asc' } },
        ],
        include: {
          household: {
            select: HOUSEHOLD_RECORD_SELECT,
          },
          collector: {
            select: COLLECTOR_SELECT,
          },
        },
      }),
      this.prisma.feeRecord.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async paySingle(
    recordId: number,
    dto: PaySingleRecordDto,
    collectorId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.feeRecord.findUnique({
        where: { id: recordId },
        include: {
          campaign: {
            select: {
              title: true,
              feeType: true,
              isMandatory: true,
            },
          },
        },
      });

      if (!record) {
        throw new NotFoundException(
          `Không tìm thấy phiếu thu với ID ${recordId}`,
        );
      }

      const updated = await this.applyRecordPayment(
        tx,
        record,
        dto.amountPaid,
        new Date(),
        collectorId,
      );

      await this.auditLogsService.logAction(
        {
          userId: collectorId,
          action: 'COLLECT_FEE',
          entityType: 'FeeRecord',
          entityId: updated.id,
          details: `Thu tiền căn hộ ${updated.household.apartmentCode} - "${updated.campaign.title}": ${dto.amountPaid.toLocaleString('vi-VN')}đ`,
        },
        tx,
      );

      return updated;
    });
  }

  async payBatch(dto: PayBatchDto, collectorId: number) {
    const recordIds = dto.items.map((item) => item.recordId);
    if (new Set(recordIds).size !== recordIds.length) {
      throw new BadRequestException(
        'Danh sách thu gộp có chứa recordId bị trùng lặp',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const records = await tx.feeRecord.findMany({
        where: { id: { in: recordIds } },
        include: {
          campaign: {
            select: {
              title: true,
              feeType: true,
              isMandatory: true,
            },
          },
        },
      });

      if (records.length !== recordIds.length) {
        const foundIds = new Set(records.map((r) => r.id));
        const missingIds = recordIds.filter((id) => !foundIds.has(id));
        throw new NotFoundException(
          `Không tìm thấy phiếu thu với ID: ${missingIds.join(', ')}`,
        );
      }

      const householdIds = new Set(records.map((r) => r.householdId));
      if (householdIds.size > 1) {
        throw new BadRequestException(
          'Tất cả các khoản thu gộp phải thuộc cùng một hộ gia đình',
        );
      }

      const recordMap = new Map(records.map((r) => [r.id, r]));
      const paidAt = new Date();
      const updatedRecords: Awaited<
        ReturnType<CollectionsService['applyRecordPayment']>
      >[] = [];

      for (const item of dto.items) {
        const record = recordMap.get(item.recordId)!;
        const updated = await this.applyRecordPayment(
          tx,
          record,
          item.amountPaid,
          paidAt,
          collectorId,
        );
        updatedRecords.push(updated);
      }

      const totalPaidInBatch = dto.items.reduce(
        (sum, item) => sum + item.amountPaid,
        0,
      );

      const apartmentCode = updatedRecords[0]?.household.apartmentCode ?? '';
      const campaignTitles = updatedRecords
        .map((r) => r.campaign.title)
        .join(', ');

      await this.auditLogsService.logAction(
        {
          userId: collectorId,
          action: 'COLLECT_FEE',
          entityType: 'FeeRecord',
          entityId: updatedRecords[0]?.id ?? null,
          details: `Thu gộp ${updatedRecords.length} khoản cho căn hộ ${apartmentCode} (${campaignTitles}): tổng ${totalPaidInBatch.toLocaleString('vi-VN')}đ`,
        },
        tx,
      );

      return {
        paidCount: updatedRecords.length,
        totalPaid: totalPaidInBatch,
        paidAt,
        records: updatedRecords,
      };
    });
  }

  async getReceipt(recordId: number) {
    const record = await this.prisma.feeRecord.findUnique({
      where: { id: recordId },
      include: {
        household: {
          select: {
            apartmentCode: true,
            ownerName: true,
          },
        },
        campaign: {
          select: {
            title: true,
            feeType: true,
          },
        },
        collector: {
          select: {
            fullName: true,
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException(
        `Không tìm thấy phiếu thu với ID ${recordId}`,
      );
    }

    if (record.status !== PaymentStatus.DA_DONG) {
      throw new BadRequestException(
        'Khoản thu này chưa được thanh toán, không thể xuất biên lai',
      );
    }

    return {
      receiptCode: `BM-${record.id}`,
      apartmentName: 'Chung cư BlueMoon',
      apartmentCode: record.household.apartmentCode,
      ownerName: record.household.ownerName,
      campaignTitle: record.campaign.title,
      feeType: record.campaign.feeType,
      amountPaid: Number(record.amountPaid),
      paidAt: record.paidAt,
      collectorName: record.collector?.fullName ?? null,
      note: record.note ?? null,
    };
  }

  async getHouseholdPaymentHistory(householdId: number) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true },
    });

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${householdId}`,
      );
    }

    return this.prisma.feeRecord.findMany({
      where: {
        householdId,
        status: PaymentStatus.DA_DONG,
      },
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      include: {
        campaign: {
          select: {
            id: true,
            title: true,
            feeType: true,
          },
        },
        collector: {
          select: COLLECTOR_SELECT,
        },
      },
    });
  }

  async updateAmountDue(
    recordId: number,
    dto: UpdateAmountDueDto,
    userId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.feeRecord.findUnique({
        where: { id: recordId },
        select: {
          id: true,
          status: true,
          amountDue: true,
          amountPaid: true,
          household: {
            select: {
              apartmentCode: true,
            },
          },
          campaign: {
            select: {
              title: true,
            },
          },
        },
      });

      if (!record) {
        throw new NotFoundException(
          `Không tìm thấy phiếu thu với ID ${recordId}`,
        );
      }

      if (record.status === PaymentStatus.DA_DONG) {
        throw new BadRequestException(
          'Khoản thu đã được thanh toán, không thể chỉnh sửa số tiền phải đóng',
        );
      }

      const paid = Number(record.amountPaid);
      const nextStatus =
        paid > 0 && paid >= dto.amountDue
          ? PaymentStatus.DA_DONG
          : PaymentStatus.CHUA_DONG;

      const updated = await tx.feeRecord.update({
        where: { id: recordId },
        data: {
          amountDue: dto.amountDue,
          ...(dto.note !== undefined && { note: dto.note }),
          status: nextStatus,
        },
        include: {
          household: {
            select: HOUSEHOLD_RECORD_SELECT,
          },
          collector: {
            select: COLLECTOR_SELECT,
          },
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_BILL',
          entityType: 'FeeRecord',
          entityId: recordId,
          details: `Cập nhật số tiền phải đóng căn hộ ${record.household.apartmentCode} - "${record.campaign.title}": ${Number(record.amountDue).toLocaleString('vi-VN')}đ -> ${dto.amountDue.toLocaleString('vi-VN')}đ${dto.note ? ` (${dto.note})` : ''}`,
        },
        tx,
      );

      return updated;
    });
  }

  async exportBillTemplate(campaignId: number) {
    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true, title: true },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${campaignId}`);
    }

    const records = await this.prisma.feeRecord.findMany({
      where: { campaignId },
      orderBy: { household: { apartmentCode: 'asc' } },
      include: {
        household: {
          select: {
            apartmentCode: true,
            ownerName: true,
          },
        },
      },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Mau_Thu_Ho');

    const headerRow = worksheet.addRow([
      'Ma_Can_Ho',
      'Chu_Ho',
      'So_Tien_Phai_Dong',
      'Ghi_Chu_Chi_So',
    ]);
    headerRow.font = { bold: true };

    for (const record of records) {
      const row = worksheet.addRow([
        record.household.apartmentCode,
        record.household.ownerName,
        Number(record.amountDue),
        record.note ?? '',
      ]);
      row.getCell(3).numFmt = '#,##0';
    }

    worksheet.columns = [
      { width: 16 },
      { width: 28 },
      { width: 22 },
      { width: 38 },
    ];

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      buffer,
      filename: 'mau-thu-ho.xlsx',
    };
  }

  private extractCellString(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object' && 'text' in value) {
      return String((value as { text: unknown }).text ?? '').trim();
    }
    if (typeof value === 'object' && 'result' in value) {
      return String((value as { result: unknown }).result ?? '').trim();
    }
    return String(value).trim();
  }

  async importBills(
    campaignId: number,
    file: Express.Multer.File | undefined,
    userId: number,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Vui lòng tải lên file Excel (.xlsx)');
    }

    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true, title: true },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${campaignId}`);
    }

    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer);
    } catch {
      throw new BadRequestException(
        'File tải lên không đúng định dạng Excel (.xlsx)',
      );
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException('File Excel không chứa trang tính nào');
    }

    const parsedRows: Array<{
      rowNumber: number;
      apartmentCode: string;
      rawAmount: string;
      note: string;
    }> = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber < 2) return;
      const apartmentCode = this.extractCellString(row.getCell(1).value);
      const rawAmount = this.extractCellString(row.getCell(3).value);
      const note = this.extractCellString(row.getCell(4).value);

      if (!apartmentCode && !rawAmount && !note) {
        return;
      }

      parsedRows.push({
        rowNumber,
        apartmentCode,
        rawAmount,
        note,
      });
    });

    return this.prisma.$transaction(async (tx) => {
      const records = await tx.feeRecord.findMany({
        where: { campaignId },
        include: {
          household: {
            select: {
              apartmentCode: true,
            },
          },
        },
      });

      const recordByCode = new Map(
        records.map((r) => [r.household.apartmentCode.toUpperCase(), r]),
      );

      let updatedCount = 0;
      let skippedCount = 0;
      const errors: string[] = [];

      for (const item of parsedRows) {
        const normalizedCode = item.apartmentCode.toUpperCase();
        const record = recordByCode.get(normalizedCode);

        if (!record) {
          skippedCount += 1;
          errors.push(
            `Dòng ${item.rowNumber}: Không tìm thấy căn hộ "${item.apartmentCode}" trong đợt thu này`,
          );
          continue;
        }

        if (record.status === PaymentStatus.DA_DONG) {
          skippedCount += 1;
          errors.push(
            `Dòng ${item.rowNumber} (${item.apartmentCode}): Đã thanh toán (DA_DONG), bỏ qua cập nhật`,
          );
          continue;
        }

        const numericAmount = Number(item.rawAmount.replace(/,/g, ''));
        if (
          item.rawAmount === '' ||
          Number.isNaN(numericAmount) ||
          !Number.isFinite(numericAmount) ||
          numericAmount < 0
        ) {
          skippedCount += 1;
          errors.push(
            `Dòng ${item.rowNumber} (${item.apartmentCode}): Số tiền "${item.rawAmount}" không hợp lệ`,
          );
          continue;
        }

        const paid = Number(record.amountPaid);
        const nextStatus =
          paid > 0 && paid >= numericAmount
            ? PaymentStatus.DA_DONG
            : PaymentStatus.CHUA_DONG;

        await tx.feeRecord.update({
          where: { id: record.id },
          data: {
            amountDue: numericAmount,
            note: item.note || null,
            status: nextStatus,
          },
        });

        updatedCount += 1;
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'IMPORT_BILLS',
          entityType: 'FeeCampaign',
          entityId: campaignId,
          details: `Import Excel hóa đơn cho đợt "${campaign.title}": cập nhật ${updatedCount} hộ, bỏ qua ${skippedCount} dòng`,
        },
        tx,
      );

      return {
        updatedCount,
        skippedCount,
        errors,
      };
    });
  }
}
