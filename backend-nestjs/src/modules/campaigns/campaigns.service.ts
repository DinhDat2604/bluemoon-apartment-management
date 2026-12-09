import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FeeType,
  PaymentStatus,
  Prisma,
  VehicleType,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { QueryCampaignDto } from './dto/query-campaign.dto';

const CREATED_BY_SELECT = {
  id: true,
  username: true,
  fullName: true,
} as const;

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatCampaignSummary<
    T extends {
      feeRecords: Array<{
        amountDue: Prisma.Decimal | number | string;
        amountPaid: Prisma.Decimal | number | string;
        status: PaymentStatus;
      }>;
    },
  >(campaign: T) {
    const { feeRecords, ...campaignData } = campaign;
    let paidHouseholds = 0;
    let totalExpectedAmount = 0;
    let totalCollectedAmount = 0;

    for (const record of feeRecords) {
      if (record.status === PaymentStatus.DA_DONG) {
        paidHouseholds += 1;
      }
      totalExpectedAmount += Number(record.amountDue);
      totalCollectedAmount += Number(record.amountPaid);
    }

    return {
      ...campaignData,
      totalHouseholds: feeRecords.length,
      paidHouseholds,
      totalExpectedAmount,
      totalCollectedAmount,
    };
  }

  private formatVnd(amount: number): string {
    return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
  }

  async create(dto: CreateCampaignDto, createdById: number) {
    const startDate = new Date(dto.startDate);
    const dueDate = new Date(dto.dueDate);

    if (dueDate < startDate) {
      throw new BadRequestException(
        'Ngày hết hạn (dueDate) phải lớn hơn hoặc bằng ngày bắt đầu (startDate)',
      );
    }

    const isAreaBased =
      dto.feeType === FeeType.PHI_DICH_VU ||
      dto.feeType === FeeType.PHI_QUAN_LY;
    const isParking = dto.feeType === FeeType.PHI_GUI_XE;
    const isUtility =
      dto.feeType === FeeType.TIEN_DIEN ||
      dto.feeType === FeeType.TIEN_NUOC ||
      dto.feeType === FeeType.TIEN_INTERNET;
    const isMandatory = isAreaBased || isParking || isUtility;

    if (isAreaBased && dto.unitPrice <= 0) {
      throw new BadRequestException(
        'Đơn giá (unitPrice) phải lớn hơn 0 đối với phí dịch vụ hoặc phí quản lý',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (isParking) {
        const householdsWithVehicles = await tx.household.findMany({
          select: {
            id: true,
            vehicles: {
              where: { isActive: true },
              select: { vehicleType: true },
            },
          },
        });

        const eligibleHouseholds = householdsWithVehicles.filter(
          (h) => h.vehicles.length > 0,
        );

        if (eligibleHouseholds.length === 0) {
          throw new BadRequestException(
            'Chưa có hộ gia đình nào đăng ký phương tiện đang hoạt động',
          );
        }

        const campaign = await tx.feeCampaign.create({
          data: {
            title: dto.title,
            feeType: dto.feeType,
            unitPrice: 0,
            isMandatory: true,
            startDate,
            dueDate,
            createdById,
          },
          include: {
            createdBy: {
              select: CREATED_BY_SELECT,
            },
          },
        });

        const feeRecordsData = eligibleHouseholds.map((household) => {
          let xeMayCount = 0;
          let oToCount = 0;

          for (const vehicle of household.vehicles) {
            if (vehicle.vehicleType === VehicleType.XE_MAY) {
              xeMayCount += 1;
            } else if (vehicle.vehicleType === VehicleType.O_TO) {
              oToCount += 1;
            }
          }

          const xeMayFee = xeMayCount * 70000;
          const oToFee = oToCount * 1200000;
          const amountDue = xeMayFee + oToFee;

          const noteParts: string[] = [];
          if (xeMayCount > 0) {
            noteParts.push(`${xeMayCount} xe máy (${this.formatVnd(xeMayFee)})`);
          }
          if (oToCount > 0) {
            noteParts.push(`${oToCount} ô tô (${this.formatVnd(oToFee)})`);
          }

          return {
            householdId: household.id,
            campaignId: campaign.id,
            amountDue,
            amountPaid: 0,
            status: PaymentStatus.CHUA_DONG,
            note: noteParts.join(', '),
          };
        });

        await tx.feeRecord.createMany({
          data: feeRecordsData,
        });

        return {
          ...campaign,
          totalHouseholds: feeRecordsData.length,
        };
      }

      const households = await tx.household.findMany({
        select: { id: true, areaM2: true },
      });

      if (households.length === 0) {
        throw new BadRequestException(
          'Chưa có hộ gia đình nào trong hệ thống để lập danh sách thu phí',
        );
      }

      const campaign = await tx.feeCampaign.create({
        data: {
          title: dto.title,
          feeType: dto.feeType,
          unitPrice: isAreaBased ? dto.unitPrice : 0,
          isMandatory,
          startDate,
          dueDate,
          createdById,
        },
        include: {
          createdBy: {
            select: CREATED_BY_SELECT,
          },
        },
      });

      const feeRecordsData = households.map((household) => ({
        householdId: household.id,
        campaignId: campaign.id,
        amountDue: isAreaBased
          ? Math.round(Number(household.areaM2) * dto.unitPrice)
          : 0,
        amountPaid: 0,
        status: PaymentStatus.CHUA_DONG,
      }));

      await tx.feeRecord.createMany({
        data: feeRecordsData,
      });

      return {
        ...campaign,
        totalHouseholds: households.length,
      };
    });
  }

  async findAll(query: QueryCampaignDto) {
    const where: Prisma.FeeCampaignWhereInput = {};

    if (query.feeType !== undefined) {
      where.feeType = query.feeType;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.title = { contains: keyword };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.feeCampaign.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          createdBy: {
            select: CREATED_BY_SELECT,
          },
          feeRecords: {
            select: {
              amountDue: true,
              amountPaid: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.feeCampaign.count({ where }),
    ]);

    const summarizedItems = items.map((item) =>
      this.formatCampaignSummary(item),
    );

    return createPaginatedResponse(summarizedItems, total, query);
  }

  async findOne(id: number) {
    const campaign = await this.prisma.feeCampaign.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: CREATED_BY_SELECT,
        },
        feeRecords: {
          select: {
            amountDue: true,
            amountPaid: true,
            status: true,
          },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${id}`);
    }

    return this.formatCampaignSummary(campaign);
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.feeCampaign.findUnique({
      where: { id },
      select: { id: true, title: true, feeType: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đợt thu với ID ${id}`);
    }

    const paidRecord = await this.prisma.feeRecord.findFirst({
      where: {
        campaignId: id,
        OR: [{ status: PaymentStatus.DA_DONG }, { amountPaid: { gt: 0 } }],
      },
      select: { id: true },
    });

    if (paidRecord) {
      throw new BadRequestException(
        'Không thể xóa đợt thu đã có hộ gia đình đóng tiền',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.feeRecord.deleteMany({
        where: { campaignId: id },
      });

      const deleted = await tx.feeCampaign.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_CAMPAIGN',
          entityType: 'FeeCampaign',
          entityId: id,
          details: `Xóa đợt thu "${existing.title}" (${existing.feeType})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
