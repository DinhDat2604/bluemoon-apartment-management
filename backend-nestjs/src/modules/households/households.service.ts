import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApartmentStatus,
  HouseholdType,
  InvoiceStatus,
  Prisma,
  ResidenceType,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { QueryHouseholdDto } from './dto/query-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';

const APARTMENT_SELECT = {
  id: true,
  apartmentCode: true,
  floor: true,
  area: true,
  status: true,
} as const;

const ACTIVE_RESIDENT_SELECT = {
  id: true,
  fullName: true,
  cccd: true,
  phone: true,
  relationship: true,
  residenceType: true,
  isHead: true,
  isActive: true,
  startDate: true,
} as const;

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private mapApartmentStatus(
    type: HouseholdType,
    isActive: boolean,
  ): ApartmentStatus {
    if (!isActive) return ApartmentStatus.TRONG;
    return type === HouseholdType.THUE_NHA
      ? ApartmentStatus.CHO_THUE
      : ApartmentStatus.CHINH_CHU;
  }

  private formatHousehold<
    T extends {
      apartment: {
        id: number;
        apartmentCode: string;
        floor: number;
        area: Prisma.Decimal;
        status: ApartmentStatus;
      };
      residents: Array<unknown>;
    },
  >(household: T) {
    return {
      ...household,
      apartment: {
        ...household.apartment,
        area: Number(household.apartment.area),
      },
      activeResidentsCount: household.residents.length,
    };
  }

  async findAll(query: QueryHouseholdDto) {
    const where: Prisma.HouseholdWhereInput = {};

    if (query.type !== undefined) {
      where.type = query.type;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.floor !== undefined) {
      where.apartment = { floor: query.floor };
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { householdCode: { contains: keyword } },
        { headName: { contains: keyword } },
        { phone: { contains: keyword } },
        { apartment: { apartmentCode: { contains: keyword } } },
      ];
    }

    const [rawItems, total, totalHouseholds, ownerCount, renterCount] =
      await this.prisma.$transaction([
        this.prisma.household.findMany({
          where,
          skip: query.skip,
          take: query.limit,
          orderBy: [
            { isActive: 'desc' },
            { apartment: { floor: 'asc' } },
            { apartment: { apartmentCode: 'asc' } },
          ],
          include: {
            apartment: { select: APARTMENT_SELECT },
            residents: {
              where: { isActive: true },
              orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
              select: ACTIVE_RESIDENT_SELECT,
            },
          },
        }),
        this.prisma.household.count({ where }),
        this.prisma.household.count({ where: { isActive: true } }),
        this.prisma.household.count({
          where: { isActive: true, type: HouseholdType.CHINH_CHU },
        }),
        this.prisma.household.count({
          where: { isActive: true, type: HouseholdType.THUE_NHA },
        }),
      ]);

    const items = rawItems.map((h) => this.formatHousehold(h));
    const paginated = createPaginatedResponse(items, total, query);

    return {
      ...paginated,
      totalHouseholds,
      ownerCount,
      renterCount,
    };
  }

  async findOne(id: number) {
    const household = await this.prisma.household.findUnique({
      where: { id },
      include: {
        apartment: { select: APARTMENT_SELECT },
        residents: {
          orderBy: [
            { isActive: 'desc' },
            { isHead: 'desc' },
            { createdAt: 'asc' },
          ],
        },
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

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${id}`,
      );
    }

    return {
      ...household,
      apartment: {
        ...household.apartment,
        area: Number(household.apartment.area),
      },
      activeResidentsCount: household.residents.filter((r) => r.isActive)
        .length,
      recentInvoices: household.invoices.map((inv) => ({
        ...inv,
        totalAmount: Number(inv.totalAmount),
      })),
    };
  }

  async create(dto: CreateHouseholdDto, userId: number) {
    const apartment = await this.prisma.apartment.findUnique({
      where: { id: dto.apartmentId },
      include: {
        household: {
          select: { id: true, householdCode: true, isActive: true },
        },
      },
    });

    if (!apartment) {
      throw new NotFoundException(
        `Không tìm thấy căn hộ với ID ${dto.apartmentId}`,
      );
    }

    if (apartment.household) {
      if (apartment.household.isActive) {
        throw new ConflictException(
          `Căn hộ ${apartment.apartmentCode} đang có hộ gia đình ${apartment.household.householdCode} cư trú`,
        );
      }
      throw new ConflictException(
        `Căn hộ ${apartment.apartmentCode} đã từng gắn với hộ ${apartment.household.householdCode} (đã kết thúc). Vui lòng kích hoạt/cập nhật lại hoặc xóa hồ sơ hộ cũ trước khi tạo hộ mới`,
      );
    }

    const householdCode =
      dto.householdCode ?? `HH-${apartment.apartmentCode.replace(/^P/i, '')}`;

    const duplicateCode = await this.prisma.household.findUnique({
      where: { householdCode },
      select: { id: true },
    });

    if (duplicateCode) {
      throw new ConflictException(
        `Mã hộ gia đình "${householdCode}" đã tồn tại trong hệ thống`,
      );
    }

    if (dto.headCccd) {
      const duplicateCccd = await this.prisma.resident.findUnique({
        where: { cccd: dto.headCccd },
        select: { id: true },
      });

      if (duplicateCccd) {
        throw new ConflictException(
          `Số CCCD "${dto.headCccd}" đã tồn tại trong hệ thống`,
        );
      }
    }

    const householdType = dto.type ?? HouseholdType.CHINH_CHU;
    const nextApartmentStatus = this.mapApartmentStatus(householdType, true);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.household.create({
        data: {
          householdCode,
          apartmentId: dto.apartmentId,
          headName: dto.headName,
          phone: dto.phone,
          type: householdType,
          moveInDate: new Date(dto.moveInDate),
          isActive: true,
        },
      });

      if (dto.headCccd) {
        const defaultResidenceType =
          dto.headResidenceType ??
          (householdType === HouseholdType.THUE_NHA
            ? ResidenceType.TAM_TRU
            : ResidenceType.THUONG_TRU);

        await tx.resident.create({
          data: {
            householdId: created.id,
            fullName: dto.headName,
            dob: dto.headDob ? new Date(dto.headDob) : null,
            gender: dto.headGender ?? null,
            cccd: dto.headCccd,
            phone: dto.phone,
            backupPhone: dto.headBackupPhone ?? null,
            permanentAddress:
              dto.headPermanentAddress ??
              `${apartment.apartmentCode} Chung cư BlueMoon`,
            relationship: 'Chủ hộ',
            residenceType: defaultResidenceType,
            startDate: new Date(dto.moveInDate),
            isHead: true,
            isActive: true,
          },
        });
      }

      await tx.apartment.update({
        where: { id: dto.apartmentId },
        data: { status: nextApartmentStatus },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_HOUSEHOLD',
          entityType: 'Household',
          entityId: created.id,
          details: `Lập hộ gia đình ${created.householdCode} tại căn hộ ${apartment.apartmentCode} (Chủ hộ: ${created.headName}, hình thức: ${created.type})`,
        },
        tx,
      );

      const full = await tx.household.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          apartment: { select: APARTMENT_SELECT },
          residents: {
            where: { isActive: true },
            orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
            select: ACTIVE_RESIDENT_SELECT,
          },
        },
      });

      return this.formatHousehold(full);
    });
  }

  async update(id: number, dto: UpdateHouseholdDto, userId: number) {
    const existing = await this.prisma.household.findUnique({
      where: { id },
      include: {
        apartment: { select: { id: true, apartmentCode: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${id}`,
      );
    }

    if (
      dto.householdCode !== undefined &&
      dto.householdCode !== existing.householdCode
    ) {
      const duplicateCode = await this.prisma.household.findFirst({
        where: {
          householdCode: dto.householdCode,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicateCode) {
        throw new ConflictException(
          `Mã hộ gia đình "${dto.householdCode}" đã tồn tại trong hệ thống`,
        );
      }
    }

    const targetApartmentId = dto.apartmentId ?? existing.apartmentId;
    let targetApartmentCode = existing.apartment.apartmentCode;

    if (
      dto.apartmentId !== undefined &&
      dto.apartmentId !== existing.apartmentId
    ) {
      const targetApt = await this.prisma.apartment.findUnique({
        where: { id: dto.apartmentId },
        include: {
          household: { select: { id: true, householdCode: true, isActive: true } },
        },
      });

      if (!targetApt) {
        throw new NotFoundException(
          `Không tìm thấy căn hộ với ID ${dto.apartmentId}`,
        );
      }

      if (targetApt.household && targetApt.household.id !== id) {
        throw new ConflictException(
          `Căn hộ ${targetApt.apartmentCode} đang gắn với hộ gia đình ${targetApt.household.householdCode}`,
        );
      }

      targetApartmentCode = targetApt.apartmentCode;
    }

    const nextType = dto.type ?? existing.type;
    const nextIsActive = dto.isActive ?? existing.isActive;
    const nextAptStatus = this.mapApartmentStatus(nextType, nextIsActive);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.household.update({
        where: { id },
        data: {
          ...(dto.householdCode !== undefined && {
            householdCode: dto.householdCode,
          }),
          ...(dto.apartmentId !== undefined && {
            apartmentId: dto.apartmentId,
          }),
          ...(dto.headName !== undefined && { headName: dto.headName }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
          ...(dto.type !== undefined && { type: dto.type }),
          ...(dto.moveInDate !== undefined && {
            moveInDate: new Date(dto.moveInDate),
          }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });

      // Nếu chuyển sang căn hộ khác, trả căn hộ cũ về TRONG
      if (targetApartmentId !== existing.apartmentId) {
        await tx.apartment.update({
          where: { id: existing.apartmentId },
          data: { status: ApartmentStatus.TRONG },
        });
      }

      await tx.apartment.update({
        where: { id: targetApartmentId },
        data: { status: nextAptStatus },
      });

      // Nếu kết thúc cư trú, ngưng kích hoạt thành viên hiện tại trong hộ
      if (existing.isActive && !nextIsActive) {
        await tx.resident.updateMany({
          where: { householdId: id, isActive: true },
          data: { isActive: false },
        });
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_HOUSEHOLD',
          entityType: 'Household',
          entityId: id,
          details: `Cập nhật hộ ${updated.householdCode} (Căn hộ ${targetApartmentCode}, Chủ hộ: ${updated.headName}, trạng thái: ${updated.isActive ? 'Đang cư trú' : 'Đã kết thúc'})`,
        },
        tx,
      );

      const full = await tx.household.findUniqueOrThrow({
        where: { id },
        include: {
          apartment: { select: APARTMENT_SELECT },
          residents: {
            where: { isActive: true },
            orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
            select: ACTIVE_RESIDENT_SELECT,
          },
        },
      });

      return this.formatHousehold(full);
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.household.findUnique({
      where: { id },
      include: {
        apartment: { select: { id: true, apartmentCode: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${id}`,
      );
    }

    const unpaidCount = await this.prisma.invoice.count({
      where: {
        householdId: id,
        status: InvoiceStatus.CHUA_THANH_TOAN,
      },
    });

    if (unpaidCount > 0) {
      throw new BadRequestException(
        `Không thể xóa hộ ${existing.householdCode} vì vẫn còn ${unpaidCount} hóa đơn chưa thanh toán`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.resident.deleteMany({
        where: { householdId: id },
      });

      const deleted = await tx.household.delete({
        where: { id },
      });

      await tx.apartment.update({
        where: { id: existing.apartmentId },
        data: { status: ApartmentStatus.TRONG },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_HOUSEHOLD',
          entityType: 'Household',
          entityId: id,
          details: `Xóa hộ gia đình ${existing.householdCode} và trả căn hộ ${existing.apartment.apartmentCode} về trạng thái Trống`,
        },
        tx,
      );

      return deleted;
    });
  }
}
