import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  CampaignStatus,
  PaymentMethod,
  Prisma,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateContributionBatchDto } from './dto/create-contribution-batch.dto';
import { CreateContributionCampaignDto } from './dto/create-contribution-campaign.dto';
import { CreateContributionRecordDto } from './dto/create-contribution-record.dto';
import { QueryCampaignDetailDto } from './dto/query-campaign-detail.dto';
import { QueryContributionCampaignDto } from './dto/query-contribution-campaign.dto';
import { UpdateContributionCampaignDto } from './dto/update-contribution-campaign.dto';
import { UpdateContributionRecordDto } from './dto/update-contribution-record.dto';

const RECORD_INCLUDE = {
  household: {
    select: {
      id: true,
      householdCode: true,
      headName: true,
      phone: true,
      apartment: {
        select: {
          id: true,
          apartmentCode: true,
          floor: true,
        },
      },
    },
  },
  resident: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      phone: true,
      relationship: true,
    },
  },
} as const;

type RecordWithRelations = Prisma.ContributionRecordGetPayload<{
  include: typeof RECORD_INCLUDE;
}>;

type FormattedContributionRecord = Omit<RecordWithRelations, 'amount'> & {
  amount: number;
};

interface ResolvedContributorSnapshot {
  householdId: number | null;
  residentId: number | null;
  apartmentCode: string | null;
  householdCode: string | null;
  contributorName: string;
  relationship: string | null;
}

@Injectable()
export class ContributionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatCampaignSummary<
    T extends {
      suggestedAmount: Prisma.Decimal | null;
      records: Array<{ amount: Prisma.Decimal; householdId: number | null }>;
    },
  >(campaign: T) {
    const { records, ...rest } = campaign;
    const totalAmount = records.reduce((sum, r) => sum + Number(r.amount), 0);
    const totalRecords = records.length;
    const participatingHouseholdsCount = new Set(
      records
        .filter((r) => r.householdId !== null)
        .map((r) => r.householdId as number),
    ).size;

    return {
      ...rest,
      suggestedAmount:
        campaign.suggestedAmount !== null
          ? Number(campaign.suggestedAmount)
          : null,
      totalAmount,
      totalRecords,
      participatingHouseholdsCount,
    };
  }

  private formatRecord<
    T extends {
      amount: Prisma.Decimal;
    },
  >(record: T) {
    return {
      ...record,
      amount: Number(record.amount),
    };
  }

  private async resolveContributorSnapshot(
    tx: Prisma.TransactionClient,
    input: {
      residentId?: number | null;
      householdId?: number | null;
      apartmentCode?: string;
      householdCode?: string;
      contributorName?: string;
      relationship?: string;
    },
  ): Promise<ResolvedContributorSnapshot> {
    if (input.residentId !== undefined && input.residentId !== null) {
      const resident = await tx.resident.findUnique({
        where: { id: input.residentId },
        include: {
          household: {
            select: {
              id: true,
              householdCode: true,
              apartment: { select: { apartmentCode: true } },
            },
          },
        },
      });

      if (!resident) {
        throw new NotFoundException(
          `Không tìm thấy cư dân với ID ${input.residentId}`,
        );
      }

      if (
        input.householdId !== undefined &&
        input.householdId !== null &&
        input.householdId !== resident.householdId
      ) {
        throw new BadRequestException(
          `Cư dân "${resident.fullName}" không thuộc hộ gia đình có ID ${input.householdId}`,
        );
      }

      return {
        residentId: resident.id,
        householdId: resident.householdId,
        apartmentCode:
          input.apartmentCode ?? resident.household.apartment.apartmentCode,
        householdCode: input.householdCode ?? resident.household.householdCode,
        contributorName: input.contributorName ?? resident.fullName,
        relationship: input.relationship ?? resident.relationship,
      };
    }

    if (input.householdId !== undefined && input.householdId !== null) {
      const household = await tx.household.findUnique({
        where: { id: input.householdId },
        include: {
          apartment: { select: { apartmentCode: true } },
          residents: {
            where: { isActive: true, isHead: true },
            take: 1,
            select: { fullName: true, relationship: true },
          },
        },
      });

      if (!household) {
        throw new NotFoundException(
          `Không tìm thấy hộ gia đình với ID ${input.householdId}`,
        );
      }

      const headResident = household.residents[0] ?? null;

      return {
        residentId: null,
        householdId: household.id,
        apartmentCode:
          input.apartmentCode ?? household.apartment.apartmentCode,
        householdCode: input.householdCode ?? household.householdCode,
        contributorName:
          input.contributorName ??
          headResident?.fullName ??
          household.headName,
        relationship:
          input.relationship ?? headResident?.relationship ?? 'Chủ hộ',
      };
    }

    if (!input.contributorName) {
      throw new BadRequestException(
        'Vui lòng nhập tên người đóng góp hoặc chọn cư dân / hộ gia đình',
      );
    }

    return {
      residentId: null,
      householdId: null,
      apartmentCode: input.apartmentCode ?? null,
      householdCode: input.householdCode ?? null,
      contributorName: input.contributorName,
      relationship: input.relationship ?? null,
    };
  }

  async findAllCampaigns(query: QueryContributionCampaignDto) {
    const where: Prisma.ContributionCampaignWhereInput = {};

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { code: { contains: keyword } },
        { title: { contains: keyword } },
        { organizer: { contains: keyword } },
      ];
    }

    const [
      rawItems,
      total,
      totalCampaigns,
      openCount,
      closedCount,
      grandAgg,
      totalActiveHouseholds,
    ] = await this.prisma.$transaction([
      this.prisma.contributionCampaign.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }, { id: 'desc' }],
        include: {
          records: {
            select: {
              amount: true,
              householdId: true,
            },
          },
        },
      }),
      this.prisma.contributionCampaign.count({ where }),
      this.prisma.contributionCampaign.count(),
      this.prisma.contributionCampaign.count({
        where: { status: CampaignStatus.DANG_MO },
      }),
      this.prisma.contributionCampaign.count({
        where: { status: CampaignStatus.DA_DONG },
      }),
      this.prisma.contributionRecord.aggregate({
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.household.count({ where: { isActive: true } }),
    ]);

    const items = rawItems.map((camp) => this.formatCampaignSummary(camp));
    const paginated = createPaginatedResponse(items, total, query);

    return {
      ...paginated,
      summary: {
        totalCampaigns,
        openCount,
        closedCount,
        grandTotalAmount: Number(grandAgg._sum.amount ?? 0),
        grandTotalRecords: grandAgg._count._all,
        totalActiveHouseholds,
      },
    };
  }

  async findOneCampaign(id: number, query: QueryCampaignDetailDto) {
    const campaign = await this.prisma.contributionCampaign.findUnique({
      where: { id },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt vận động với ID ${id}`);
    }

    const filteredWhere: Prisma.ContributionRecordWhereInput = {
      campaignId: id,
    };

    if (query.paymentMethod !== undefined) {
      filteredWhere.paymentMethod = query.paymentMethod;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      filteredWhere.OR = [
        { apartmentCode: { contains: keyword } },
        { householdCode: { contains: keyword } },
        { contributorName: { contains: keyword } },
        { household: { headName: { contains: keyword } } },
        { note: { contains: keyword } },
      ];
    }

    const [allCampaignRecords, rawFilteredRecords, totalActiveHouseholds] =
      await this.prisma.$transaction([
        this.prisma.contributionRecord.findMany({
          where: { campaignId: id },
          select: {
            amount: true,
            householdId: true,
            paymentMethod: true,
          },
        }),
        this.prisma.contributionRecord.findMany({
          where: filteredWhere,
          orderBy: [{ contributedAt: 'desc' }, { id: 'desc' }],
          include: RECORD_INCLUDE,
        }),
        this.prisma.household.count({ where: { isActive: true } }),
      ]);

    let totalAmount = 0;
    let cashAmount = 0;
    let cashCount = 0;
    let transferAmount = 0;
    let transferCount = 0;
    const uniqueHouseholds = new Set<number>();

    for (const rec of allCampaignRecords) {
      const amt = Number(rec.amount);
      totalAmount += amt;
      if (rec.householdId !== null) {
        uniqueHouseholds.add(rec.householdId);
      }
      if (rec.paymentMethod === PaymentMethod.TIEN_MAT) {
        cashAmount += amt;
        cashCount += 1;
      } else {
        transferAmount += amt;
        transferCount += 1;
      }
    }

    const participatingHouseholdsCount = uniqueHouseholds.size;
    const participationRate =
      totalActiveHouseholds > 0
        ? Number(
            ((participatingHouseholdsCount / totalActiveHouseholds) * 100).toFixed(
              1,
            ),
          )
        : 0;

    const records = rawFilteredRecords.map((r) => this.formatRecord(r));
    const filteredTotalAmount = records.reduce((s, r) => s + r.amount, 0);

    return {
      ...campaign,
      suggestedAmount:
        campaign.suggestedAmount !== null
          ? Number(campaign.suggestedAmount)
          : null,
      totalAmount,
      totalRecords: allCampaignRecords.length,
      participatingHouseholdsCount,
      statistics: {
        totalAmount,
        totalRecords: allCampaignRecords.length,
        participatingHouseholdsCount,
        totalActiveHouseholds,
        participationRate,
        cashAmount,
        cashCount,
        transferAmount,
        transferCount,
        filteredCount: records.length,
        filteredTotalAmount,
      },
      records,
    };
  }

  async createCampaign(dto: CreateContributionCampaignDto, userId: number) {
    const startDate = new Date(dto.startDate);
    const endDate =
      dto.endDate !== undefined && dto.endDate !== null
        ? new Date(dto.endDate)
        : null;

    if (endDate && endDate < startDate) {
      throw new BadRequestException(
        'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu',
      );
    }

    const code =
      dto.code ??
      `QUY-${startDate.getFullYear()}-${Date.now().toString().slice(-6)}`;

    const duplicate = await this.prisma.contributionCampaign.findUnique({
      where: { code },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException(`Mã đợt vận động "${code}" đã tồn tại`);
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.contributionCampaign.create({
        data: {
          code,
          title: dto.title,
          organizer:
            dto.organizer ?? 'BQT phối hợp Tổ dân phố & UBND Phường',
          description: dto.description ?? null,
          suggestedAmount:
            dto.suggestedAmount !== undefined ? dto.suggestedAmount : null,
          startDate,
          endDate,
          status: dto.status ?? CampaignStatus.DANG_MO,
        },
        include: {
          records: {
            select: { amount: true, householdId: true },
          },
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_CONTRIBUTION_CAMPAIGN',
          entityType: 'ContributionCampaign',
          entityId: created.id,
          details: `Tạo đợt vận động "${created.title}" (${created.code})`,
        },
        tx,
      );

      return this.formatCampaignSummary(created);
    });
  }

  async updateCampaign(
    id: number,
    dto: UpdateContributionCampaignDto,
    userId: number,
  ) {
    const existing = await this.prisma.contributionCampaign.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đợt vận động với ID ${id}`);
    }

    if (dto.code !== undefined && dto.code !== existing.code) {
      const duplicate = await this.prisma.contributionCampaign.findUnique({
        where: { code: dto.code },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException(`Mã đợt vận động "${dto.code}" đã tồn tại`);
      }
    }

    const effectiveStart =
      dto.startDate !== undefined ? new Date(dto.startDate) : existing.startDate;
    const effectiveEnd =
      dto.endDate === undefined
        ? existing.endDate
        : dto.endDate === null
          ? null
          : new Date(dto.endDate);

    if (effectiveEnd && effectiveEnd < effectiveStart) {
      throw new BadRequestException(
        'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.contributionCampaign.update({
        where: { id },
        data: {
          ...(dto.code !== undefined && { code: dto.code }),
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.organizer !== undefined && { organizer: dto.organizer }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.suggestedAmount !== undefined && {
            suggestedAmount: dto.suggestedAmount,
          }),
          ...(dto.startDate !== undefined && { startDate: effectiveStart }),
          ...(dto.endDate !== undefined && { endDate: effectiveEnd }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
        include: {
          records: {
            select: { amount: true, householdId: true },
          },
        },
      });

      const statusNote =
        dto.status !== undefined && dto.status !== existing.status
          ? ` (trạng thái: ${existing.status} -> ${dto.status})`
          : '';

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_CONTRIBUTION_CAMPAIGN',
          entityType: 'ContributionCampaign',
          entityId: id,
          details: `Cập nhật đợt vận động "${updated.title}" (${updated.code})${statusNote}`,
        },
        tx,
      );

      return this.formatCampaignSummary(updated);
    });
  }

  async removeCampaign(id: number, userId: number) {
    const existing = await this.prisma.contributionCampaign.findUnique({
      where: { id },
      include: {
        _count: { select: { records: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đợt vận động với ID ${id}`);
    }

    if (existing._count.records > 0) {
      throw new BadRequestException(
        `Đợt vận động "${existing.title}" đã có ${existing._count.records} lượt đóng góp, không thể xóa`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.contributionCampaign.delete({ where: { id } });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_CONTRIBUTION_CAMPAIGN',
          entityType: 'ContributionCampaign',
          entityId: id,
          details: `Xóa đợt vận động "${existing.title}" (${existing.code})`,
        },
        tx,
      );

      return deleted;
    });
  }

  private buildRecordCreateData(
    campaignId: number,
    snapshot: ResolvedContributorSnapshot,
    input: CreateContributionRecordDto,
  ) {
    return {
      campaignId,
      householdId: snapshot.householdId,
      residentId: snapshot.residentId,
      apartmentCode: snapshot.apartmentCode,
      householdCode: snapshot.householdCode,
      contributorName: snapshot.contributorName,
      relationship: snapshot.relationship,
      amount: Number(input.amount),
      paymentMethod: input.paymentMethod ?? PaymentMethod.TIEN_MAT,
      contributedAt: input.contributedAt
        ? new Date(input.contributedAt)
        : new Date(),
      note: input.note ?? null,
    };
  }

  async addRecord(
    campaignId: number,
    dto: CreateContributionRecordDto,
    userId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await tx.contributionCampaign.findUnique({
        where: { id: campaignId },
      });

      if (!campaign) {
        throw new NotFoundException(
          `Không tìm thấy đợt vận động với ID ${campaignId}`,
        );
      }

      if (campaign.status !== CampaignStatus.DANG_MO) {
        throw new BadRequestException(
          `Đợt vận động "${campaign.title}" đã đóng, không thể ghi nhận thêm đóng góp`,
        );
      }

      const snapshot = await this.resolveContributorSnapshot(tx, dto);
      const data = this.buildRecordCreateData(campaignId, snapshot, dto);

      const created = await tx.contributionRecord.create({
        data,
        include: RECORD_INCLUDE,
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_CONTRIBUTION_RECORD',
          entityType: 'ContributionRecord',
          entityId: created.id,
          details: `Ghi nhận ủng hộ ${data.amount.toLocaleString('vi-VN')}đ vào "${campaign.code}" từ "${snapshot.contributorName}"${snapshot.apartmentCode ? ` (${snapshot.apartmentCode})` : ''}`,
        },
        tx,
      );

      return this.formatRecord(created);
    });
  }

  async addRecordsBatch(
    campaignId: number,
    dto: CreateContributionBatchDto,
    userId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await tx.contributionCampaign.findUnique({
        where: { id: campaignId },
      });

      if (!campaign) {
        throw new NotFoundException(
          `Không tìm thấy đợt vận động với ID ${campaignId}`,
        );
      }

      if (campaign.status !== CampaignStatus.DANG_MO) {
        throw new BadRequestException(
          `Đợt vận động "${campaign.title}" đã đóng, không thể ghi nhận đóng góp`,
        );
      }

      const createdItems: FormattedContributionRecord[] = [];
      let totalAmount = 0;

      for (const item of dto.items) {
        const snapshot = await this.resolveContributorSnapshot(tx, item);
        const data = this.buildRecordCreateData(campaignId, snapshot, item);
        totalAmount += data.amount;

        const created = await tx.contributionRecord.create({
          data,
          include: RECORD_INCLUDE,
        });

        createdItems.push(this.formatRecord(created));
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_CONTRIBUTION_BATCH',
          entityType: 'ContributionCampaign',
          entityId: campaignId,
          details: `Nhập nhanh ${createdItems.length} lượt ủng hộ (tổng ${totalAmount.toLocaleString('vi-VN')}đ) cho đợt "${campaign.code}"`,
        },
        tx,
      );

      return {
        campaignId,
        createdCount: createdItems.length,
        totalAmount,
        items: createdItems,
      };
    });
  }

  async updateRecord(
    id: number,
    dto: UpdateContributionRecordDto,
    userId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.contributionRecord.findUnique({
        where: { id },
        include: {
          campaign: {
            select: { id: true, code: true, title: true, status: true },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException(
          `Không tìm thấy lượt đóng góp với ID ${id}`,
        );
      }

      if (existing.campaign.status !== CampaignStatus.DANG_MO) {
        throw new BadRequestException(
          `Đợt vận động "${existing.campaign.title}" đã đóng, không thể sửa lượt đóng góp`,
        );
      }

      let snapshotData: Partial<ResolvedContributorSnapshot> = {};

      const isChangingResidentOrHousehold =
        dto.residentId !== undefined || dto.householdId !== undefined;

      if (isChangingResidentOrHousehold) {
        const nextResidentId =
          dto.residentId !== undefined ? dto.residentId : existing.residentId;
        const nextHouseholdId =
          dto.householdId !== undefined
            ? dto.householdId
            : existing.householdId;

        if (nextResidentId === null && nextHouseholdId === null) {
          const nextName = dto.contributorName ?? existing.contributorName;
          if (!nextName) {
            throw new BadRequestException(
              'Tên người đóng góp không được để trống',
            );
          }
          snapshotData = {
            residentId: null,
            householdId: null,
            apartmentCode:
              dto.apartmentCode !== undefined
                ? dto.apartmentCode
                : existing.apartmentCode,
            householdCode:
              dto.householdCode !== undefined
                ? dto.householdCode
                : existing.householdCode,
            contributorName: nextName,
            relationship:
              dto.relationship !== undefined
                ? dto.relationship
                : existing.relationship,
          };
        } else {
          snapshotData = await this.resolveContributorSnapshot(tx, {
            residentId: nextResidentId,
            householdId: nextHouseholdId,
            apartmentCode: dto.apartmentCode,
            householdCode: dto.householdCode,
            contributorName: dto.contributorName,
            relationship: dto.relationship,
          });
        }
      } else {
        if (dto.apartmentCode !== undefined) {
          snapshotData.apartmentCode = dto.apartmentCode;
        }
        if (dto.householdCode !== undefined) {
          snapshotData.householdCode = dto.householdCode;
        }
        if (dto.contributorName !== undefined) {
          snapshotData.contributorName = dto.contributorName;
        }
        if (dto.relationship !== undefined) {
          snapshotData.relationship = dto.relationship;
        }
      }

      const updated = await tx.contributionRecord.update({
        where: { id },
        data: {
          ...snapshotData,
          ...(dto.amount !== undefined && { amount: Number(dto.amount) }),
          ...(dto.paymentMethod !== undefined && {
            paymentMethod: dto.paymentMethod,
          }),
          ...(dto.contributedAt !== undefined && {
            contributedAt: new Date(dto.contributedAt),
          }),
          ...(dto.note !== undefined && { note: dto.note }),
        },
        include: RECORD_INCLUDE,
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_CONTRIBUTION_RECORD',
          entityType: 'ContributionRecord',
          entityId: id,
          details: `Cập nhật lượt đóng góp #${id} thuộc "${existing.campaign.code}": "${updated.contributorName}" — ${Number(updated.amount).toLocaleString('vi-VN')}đ`,
        },
        tx,
      );

      return this.formatRecord(updated);
    });
  }

  async removeRecord(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.contributionRecord.findUnique({
        where: { id },
        include: {
          campaign: {
            select: { id: true, code: true, title: true, status: true },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException(
          `Không tìm thấy lượt đóng góp với ID ${id}`,
        );
      }

      if (existing.campaign.status !== CampaignStatus.DANG_MO) {
        throw new BadRequestException(
          `Đợt vận động "${existing.campaign.title}" đã đóng, không thể xóa lượt đóng góp`,
        );
      }

      const deleted = await tx.contributionRecord.delete({ where: { id } });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_CONTRIBUTION_RECORD',
          entityType: 'ContributionRecord',
          entityId: id,
          details: `Xóa lượt đóng góp #${id} (${Number(existing.amount).toLocaleString('vi-VN')}đ từ "${existing.contributorName}") khỏi đợt "${existing.campaign.code}"`,
        },
        tx,
      );

      return this.formatRecord(deleted);
    });
  }

  private formatDateTimeVn(value: Date | string): string {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  }

  async exportCampaignExcel(
    id: number,
    query: QueryCampaignDetailDto,
  ): Promise<Buffer> {
    const detail = await this.findOneCampaign(id, query);
    const exportedAt = this.formatDateTimeVn(new Date());

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BlueMoon Condominium Admin';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Dong gop cong khai');

    sheet.mergeCells('A1:I1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'BẢNG TỔNG HỢP CÔNG KHAI ĐÓNG GÓP QUỸ TỰ NGUYỆN';
    titleCell.font = { size: 14, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 28;

    sheet.mergeCells('A2:I2');
    const campaignCell = sheet.getCell('A2');
    campaignCell.value = `Đợt vận động: ${detail.title} (${detail.code}) — Đơn vị phối hợp: ${detail.organizer}`;
    campaignCell.font = { size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
    campaignCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 22;

    const totalExportAmount = detail.records.reduce(
      (sum, r) => sum + Number(r.amount),
      0,
    );

    sheet.mergeCells('A3:I3');
    const summaryCell = sheet.getCell('A3');
    summaryCell.value = `Số hộ tham gia toàn đợt: ${detail.statistics.participatingHouseholdsCount}/${detail.statistics.totalActiveHouseholds} hộ (${detail.statistics.participationRate}%) | Số lượt trong bảng: ${detail.records.length} | Tổng tiền: ${totalExportAmount.toLocaleString('vi-VN')} đ | Ngày xuất: ${exportedAt}`;
    summaryCell.font = { size: 10, italic: true, color: { argb: 'FF475569' } };
    summaryCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(3).height = 20;

    const headerRow = sheet.getRow(5);
    headerRow.values = [
      'STT',
      'Căn hộ',
      'Mã hộ',
      'Họ tên người đóng góp',
      'Quan hệ',
      'Số tiền ủng hộ',
      'Hình thức',
      'Ngày đóng góp',
      'Ghi chú',
    ];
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
      cell.border = thinBorder;
    });

    detail.records.forEach((record, index) => {
      const row = sheet.getRow(6 + index);
      const aptCode =
        record.apartmentCode ??
        record.household?.apartment?.apartmentCode ??
        '-';
      const hhCode =
        record.householdCode ?? record.household?.householdCode ?? '-';
      const paymentLabel =
        record.paymentMethod === PaymentMethod.CHUYEN_KHOAN
          ? 'Chuyển khoản'
          : 'Tiền mặt';

      row.values = [
        index + 1,
        aptCode,
        hhCode,
        record.contributorName,
        record.relationship ?? '-',
        Number(record.amount),
        paymentLabel,
        this.formatDateTimeVn(record.contributedAt),
        record.note ?? '',
      ];
      row.height = 22;
      row.eachCell((cell, colNumber) => {
        const isCurrency = colNumber === 6;
        const isCenter = [1, 2, 3, 5, 7, 8].includes(colNumber);
        cell.alignment = {
          horizontal: isCurrency ? 'right' : isCenter ? 'center' : 'left',
          vertical: 'middle',
          wrapText: true,
        };
        cell.border = thinBorder;
        if (isCurrency) {
          cell.numFmt = '#,##0 "đ"';
        }
      });
    });

    const totalRow = sheet.getRow(6 + detail.records.length);
    totalRow.values = [
      '',
      'TỔNG CỘNG',
      `${detail.records.length} lượt`,
      '',
      '',
      totalExportAmount,
      '',
      '',
      '',
    ];
    totalRow.height = 24;
    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' },
      };
      cell.alignment = {
        horizontal:
          colNumber === 6 ? 'right' : [2, 3].includes(colNumber) ? 'center' : 'left',
        vertical: 'middle',
      };
      cell.border = thinBorder;
      if (colNumber === 6) {
        cell.numFmt = '#,##0 "đ"';
      }
    });

    sheet.columns = [
      { width: 7 },
      { width: 12 },
      { width: 13 },
      { width: 26 },
      { width: 14 },
      { width: 20 },
      { width: 16 },
      { width: 20 },
      { width: 32 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
