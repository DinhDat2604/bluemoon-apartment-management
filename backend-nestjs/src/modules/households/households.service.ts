import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentStatus,
  Prisma,
  ResidentStatus,
  VehicleType,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { QueryFeeNoticesDto } from './dto/query-fee-notices.dto';
import { QueryHouseholdDto } from './dto/query-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';

const VEHICLE_MONTHLY_FEE: Record<VehicleType, number> = {
  [VehicleType.XE_MAY]: 70000,
  [VehicleType.O_TO]: 1200000,
};

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async findAll(query: QueryHouseholdDto) {
    const where: Prisma.HouseholdWhereInput = {};

    if (query.floor !== undefined) {
      where.floor = query.floor;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { apartmentCode: { contains: keyword } },
        { ownerName: { contains: keyword } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.household.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
        include: {
          _count: {
            select: {
              residents: {
                where: { status: { not: ResidentStatus.CHUYEN_DI } },
              },
            },
          },
        },
      }),
      this.prisma.household.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async findOne(id: number) {
    const household = await this.prisma.household.findUnique({
      where: { id },
      include: {
        residents: {
          orderBy: { id: 'asc' },
        },
        feeRecords: {
          where: { status: PaymentStatus.CHUA_DONG },
          select: {
            amountDue: true,
            amountPaid: true,
          },
        },
      },
    });

    if (!household) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    const { feeRecords, ...householdData } = household;
    const unpaidAmount = feeRecords.reduce(
      (sum, record) => sum + (Number(record.amountDue) - Number(record.amountPaid)),
      0,
    );

    return {
      ...householdData,
      unpaidAmount,
    };
  }

  async create(dto: CreateHouseholdDto) {
    const existing = await this.prisma.household.findUnique({
      where: { apartmentCode: dto.apartmentCode },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
      );
    }

    return this.prisma.household.create({
      data: dto,
    });
  }

  async update(id: number, dto: UpdateHouseholdDto) {
    const existing = await this.prisma.household.findUnique({
      where: { id },
      select: { id: true, apartmentCode: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    if (dto.apartmentCode && dto.apartmentCode !== existing.apartmentCode) {
      const duplicate = await this.prisma.household.findUnique({
        where: { apartmentCode: dto.apartmentCode },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
        );
      }
    }

    return this.prisma.household.update({
      where: { id },
      data: dto,
    });
  }

  async getFeeNotices(query: QueryFeeNoticesDto) {
    const householdWhere: Prisma.HouseholdWhereInput = {};
    if (query.householdId !== undefined) {
      householdWhere.id = query.householdId;
    }

    const campaignWhere: Prisma.FeeCampaignWhereInput = {};
    if (query.month !== undefined && query.year !== undefined) {
      const start = new Date(Date.UTC(query.year, query.month - 1, 1));
      const end = new Date(Date.UTC(query.year, query.month, 1));
      campaignWhere.startDate = { gte: start, lt: end };
    } else if (query.year !== undefined) {
      const start = new Date(Date.UTC(query.year, 0, 1));
      const end = new Date(Date.UTC(query.year + 1, 0, 1));
      campaignWhere.startDate = { gte: start, lt: end };
    }

    const feeRecordWhere: Prisma.FeeRecordWhereInput = {
      status: { not: PaymentStatus.DA_DONG },
      ...(query.campaignId !== undefined && { campaignId: query.campaignId }),
      ...(Object.keys(campaignWhere).length > 0 && {
        campaign: campaignWhere,
      }),
    };

    const households = await this.prisma.household.findMany({
      where: householdWhere,
      orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
      include: {
        vehicles: {
          where: { isActive: true },
          orderBy: [{ vehicleType: 'asc' }, { id: 'asc' }],
        },
        feeRecords: {
          where: feeRecordWhere,
          orderBy: { id: 'asc' },
          include: {
            campaign: {
              select: {
                id: true,
                title: true,
                feeType: true,
                startDate: true,
                dueDate: true,
              },
            },
          },
        },
      },
    });

    return households.map((h) => {
      const vehicles = h.vehicles.map((v) => ({
        id: v.id,
        vehicleType: v.vehicleType,
        licensePlate: v.licensePlate,
        brand: v.brand,
        monthlyFee: VEHICLE_MONTHLY_FEE[v.vehicleType] ?? 0,
      }));

      const unpaidItems = h.feeRecords.map((r) => {
        const amountDue = Number(r.amountDue);
        const amountPaid = Number(r.amountPaid);
        return {
          recordId: r.id,
          campaignId: r.campaignId,
          campaignTitle: r.campaign.title,
          feeType: r.campaign.feeType,
          startDate: r.campaign.startDate,
          dueDate: r.campaign.dueDate,
          amountDue,
          amountPaid,
          remainingAmount: Math.max(0, amountDue - amountPaid),
          note: r.note ?? null,
        };
      });

      const totalRemainingAmount = unpaidItems.reduce(
        (sum, item) => sum + item.remainingAmount,
        0,
      );

      return {
        household: {
          id: h.id,
          apartmentCode: h.apartmentCode,
          floor: h.floor,
          areaM2: Number(h.areaM2),
          ownerName: h.ownerName,
          phone: h.phone,
        },
        vehicles,
        unpaidItems,
        totalRemainingAmount,
      };
    });
  }

  async remove(id: number, userId: number) {
    const household = await this.prisma.household.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            residents: true,
            feeRecords: {
              where: { status: PaymentStatus.CHUA_DONG },
            },
          },
        },
      },
    });

    if (!household) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    if (household._count.residents > 0) {
      throw new BadRequestException(
        'Không thể xóa hộ gia đình đang có nhân khẩu liên kết',
      );
    }

    if (household._count.feeRecords > 0) {
      throw new BadRequestException(
        'Không thể xóa hộ gia đình đang có khoản phí chưa đóng',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.household.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_HOUSEHOLD',
          entityType: 'Household',
          entityId: id,
          details: `Xóa hộ gia đình "${household.apartmentCode}" (Chủ hộ: ${household.ownerName})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
