import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApartmentStatus,
  Prisma,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateApartmentDto } from './dto/create-apartment.dto';
import { QueryApartmentDto } from './dto/query-apartment.dto';
import { QueryApartmentVisualMapDto } from './dto/query-visual-map.dto';
import { UpdateApartmentDto } from './dto/update-apartment.dto';

const HOUSEHOLD_SUMMARY_INCLUDE = {
  select: {
    id: true,
    householdCode: true,
    headName: true,
    phone: true,
    type: true,
    moveInDate: true,
    isActive: true,
    residents: {
      where: { isActive: true },
      orderBy: [{ isHead: 'desc' as const }, { createdAt: 'asc' as const }],
      select: {
        id: true,
        fullName: true,
        cccd: true,
        phone: true,
        relationship: true,
        residenceType: true,
        isHead: true,
        startDate: true,
      },
    },
  },
};

@Injectable()
export class ApartmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatApartment<
    T extends {
      area: Prisma.Decimal;
      household?: {
        id: number;
        householdCode: string;
        headName: string;
        phone: string;
        type: string;
        moveInDate: Date;
        isActive: boolean;
        residents: Array<{
          id: number;
          fullName: string;
          cccd: string;
          phone: string | null;
          relationship: string;
          residenceType: string;
          isHead: boolean;
          startDate: Date;
        }>;
      } | null;
      invoices?: Array<{ status: string }>;
    },
  >(apt: T) {
    const activeResidentsCount = apt.household?.residents.length ?? 0;
    const latestInvoiceStatus = apt.invoices?.[0]?.status ?? null;
    const { invoices: _invoices, ...rest } = apt;
    void _invoices;

    return {
      ...rest,
      area: Number(apt.area),
      activeResidentsCount,
      latestInvoiceStatus,
    };
  }

  async findAll(query: QueryApartmentDto) {
    const where: Prisma.ApartmentWhereInput = {};

    if (query.floor !== undefined) {
      where.floor = query.floor;
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { apartmentCode: { contains: keyword } },
        { note: { contains: keyword } },
        { household: { householdCode: { contains: keyword } } },
        { household: { headName: { contains: keyword } } },
        { household: { phone: { contains: keyword } } },
      ];
    }

    const [
      rawItems,
      total,
      totalApartments,
      emptyCount,
      ownerOccupiedCount,
      rentedCount,
    ] = await this.prisma.$transaction([
      this.prisma.apartment.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
        include: {
          household: HOUSEHOLD_SUMMARY_INCLUDE,
          invoices: {
            take: 1,
            orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
            select: { status: true },
          },
        },
      }),
      this.prisma.apartment.count({ where }),
      this.prisma.apartment.count(),
      this.prisma.apartment.count({ where: { status: ApartmentStatus.TRONG } }),
      this.prisma.apartment.count({
        where: { status: ApartmentStatus.CHINH_CHU },
      }),
      this.prisma.apartment.count({
        where: { status: ApartmentStatus.CHO_THUE },
      }),
    ]);

    const items = rawItems.map((apt) => this.formatApartment(apt));
    const paginated = createPaginatedResponse(items, total, query);

    return {
      ...paginated,
      totalApartments,
      emptyCount,
      ownerOccupiedCount,
      rentedCount,
    };
  }

  async getVisualMap(query: QueryApartmentVisualMapDto) {
    const floorFrom = query.floorFrom ?? 1;
    const floorTo = query.floorTo ?? 30;

    if (floorFrom > floorTo) {
      throw new BadRequestException(
        'Khoảng tầng không hợp lệ: floorFrom không được lớn hơn floorTo',
      );
    }

    const where: Prisma.ApartmentWhereInput = {
      floor: {
        gte: floorFrom,
        lte: floorTo,
      },
    };

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { apartmentCode: { contains: keyword } },
        { household: { householdCode: { contains: keyword } } },
        { household: { headName: { contains: keyword } } },
        { household: { phone: { contains: keyword } } },
      ];
    }

    const apartments = await this.prisma.apartment.findMany({
      where,
      orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
      include: {
        household: HOUSEHOLD_SUMMARY_INCLUDE,
        invoices: {
          take: 1,
          orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
          select: { status: true },
        },
      },
    });

    const formatted = apartments.map((apt) => this.formatApartment(apt));
    const floorMap = new Map<number, typeof formatted>();

    for (const apt of formatted) {
      const list = floorMap.get(apt.floor) ?? [];
      list.push(apt);
      floorMap.set(apt.floor, list);
    }

    const hasNarrowFilter = query.status !== undefined || Boolean(keyword);
    const floors: Array<{
      floor: number;
      totalApartments: number;
      emptyCount: number;
      ownerOccupiedCount: number;
      rentedCount: number;
      apartments: typeof formatted;
    }> = [];

    for (let floor = floorFrom; floor <= floorTo; floor += 1) {
      const floorApts = floorMap.get(floor) ?? [];
      if (hasNarrowFilter && floorApts.length === 0) {
        continue;
      }

      floors.push({
        floor,
        totalApartments: floorApts.length,
        emptyCount: floorApts.filter((a) => a.status === ApartmentStatus.TRONG)
          .length,
        ownerOccupiedCount: floorApts.filter(
          (a) => a.status === ApartmentStatus.CHINH_CHU,
        ).length,
        rentedCount: floorApts.filter(
          (a) => a.status === ApartmentStatus.CHO_THUE,
        ).length,
        apartments: floorApts,
      });
    }

    return {
      buildingName: 'Chung cư BlueMoon',
      totalFloors: 30,
      floorFrom,
      floorTo,
      totalApartments: formatted.length,
      emptyCount: formatted.filter((a) => a.status === ApartmentStatus.TRONG)
        .length,
      ownerOccupiedCount: formatted.filter(
        (a) => a.status === ApartmentStatus.CHINH_CHU,
      ).length,
      rentedCount: formatted.filter(
        (a) => a.status === ApartmentStatus.CHO_THUE,
      ).length,
      floors,
    };
  }

  async findOne(id: number) {
    const apt = await this.prisma.apartment.findUnique({
      where: { id },
      include: {
        household: HOUSEHOLD_SUMMARY_INCLUDE,
        invoices: {
          take: 6,
          orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            invoiceCode: true,
            month: true,
            year: true,
            totalAmount: true,
            dueDate: true,
            status: true,
            paidAt: true,
          },
        },
      },
    });

    if (!apt) {
      throw new NotFoundException(`Không tìm thấy căn hộ với ID ${id}`);
    }

    const recentInvoices = apt.invoices.map((inv) => ({
      ...inv,
      totalAmount: Number(inv.totalAmount),
    }));

    return {
      ...this.formatApartment(apt),
      recentInvoices,
    };
  }

  async create(dto: CreateApartmentDto, userId: number) {
    const existing = await this.prisma.apartment.findUnique({
      where: { apartmentCode: dto.apartmentCode },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.apartment.create({
        data: {
          apartmentCode: dto.apartmentCode,
          floor: dto.floor,
          area: dto.area,
          status: dto.status ?? ApartmentStatus.TRONG,
          note: dto.note ?? null,
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_APARTMENT',
          entityType: 'Apartment',
          entityId: created.id,
          details: `Thêm căn hộ ${created.apartmentCode} (Tầng ${created.floor}, ${Number(created.area)} m²)`,
        },
        tx,
      );

      return {
        ...created,
        area: Number(created.area),
      };
    });
  }

  async update(id: number, dto: UpdateApartmentDto, userId: number) {
    const existing = await this.prisma.apartment.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy căn hộ với ID ${id}`);
    }

    if (
      dto.apartmentCode !== undefined &&
      dto.apartmentCode !== existing.apartmentCode
    ) {
      const duplicate = await this.prisma.apartment.findFirst({
        where: {
          apartmentCode: dto.apartmentCode,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.apartment.update({
        where: { id },
        data: {
          ...(dto.apartmentCode !== undefined && {
            apartmentCode: dto.apartmentCode,
          }),
          ...(dto.floor !== undefined && { floor: dto.floor }),
          ...(dto.area !== undefined && { area: dto.area }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.note !== undefined && { note: dto.note ?? null }),
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_APARTMENT',
          entityType: 'Apartment',
          entityId: id,
          details: `Cập nhật căn hộ ${updated.apartmentCode} (Tầng ${updated.floor}, ${Number(updated.area)} m², trạng thái: ${updated.status})`,
        },
        tx,
      );

      return {
        ...updated,
        area: Number(updated.area),
      };
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.apartment.findUnique({
      where: { id },
      include: {
        household: { select: { id: true, householdCode: true } },
        _count: { select: { invoices: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy căn hộ với ID ${id}`);
    }

    if (existing.household) {
      throw new BadRequestException(
        `Không thể xóa căn hộ ${existing.apartmentCode} vì đang liên kết với hộ gia đình ${existing.household.householdCode}`,
      );
    }

    if (existing._count.invoices > 0) {
      throw new BadRequestException(
        `Không thể xóa căn hộ ${existing.apartmentCode} vì đã có dữ liệu hóa đơn lịch sử`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.apartment.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_APARTMENT',
          entityType: 'Apartment',
          entityId: id,
          details: `Xóa căn hộ ${existing.apartmentCode} (Tầng ${existing.floor})`,
        },
        tx,
      );

      return {
        ...deleted,
        area: Number(deleted.area),
      };
    });
  }
}
