import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ResidentStatus } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateResidentDto } from './dto/create-resident.dto';
import { QueryResidentDto } from './dto/query-resident.dto';
import { UpdateResidentStatusDto } from './dto/update-resident-status.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';

const HOUSEHOLD_SELECT = {
  id: true,
  apartmentCode: true,
  floor: true,
  ownerName: true,
} as const;

@Injectable()
export class ResidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async findAll(query: QueryResidentDto) {
    const where: Prisma.ResidentWhereInput = {};

    if (query.status !== undefined) {
      where.status = query.status;
    }

    if (query.householdId !== undefined) {
      where.householdId = query.householdId;
    }

    if (query.floor !== undefined) {
      where.household = { floor: query.floor };
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { fullName: { contains: keyword } },
        { cccd: { contains: keyword } },
        { household: { apartmentCode: { contains: keyword } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.resident.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { id: 'desc' },
        include: {
          household: {
            select: HOUSEHOLD_SELECT,
          },
        },
      }),
      this.prisma.resident.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async create(dto: CreateResidentDto, userId: number) {
    const household = await this.prisma.household.findUnique({
      where: { id: dto.householdId },
      select: { id: true, apartmentCode: true },
    });

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
      );
    }

    const existingCccd = await this.prisma.resident.findUnique({
      where: { cccd: dto.cccd },
      select: { id: true },
    });

    if (existingCccd) {
      throw new ConflictException(
        `Số CCCD "${dto.cccd}" đã tồn tại trong hệ thống`,
      );
    }

    const initialStatus = dto.status ?? ResidentStatus.THUONG_TRU;

    return this.prisma.$transaction(async (tx) => {
      const resident = await tx.resident.create({
        data: {
          householdId: dto.householdId,
          fullName: dto.fullName,
          dob: new Date(dto.dob),
          cccd: dto.cccd,
          gender: dto.gender,
          relationship: dto.relationship,
          status: initialStatus,
          note: dto.note,
          ...(dto.tempResidenceEndDate !== undefined && {
            tempResidenceEndDate: dto.tempResidenceEndDate
              ? new Date(dto.tempResidenceEndDate)
              : null,
          }),
        },
        include: {
          household: {
            select: HOUSEHOLD_SELECT,
          },
        },
      });

      await tx.residentHistory.create({
        data: {
          residentId: resident.id,
          householdId: resident.householdId,
          oldStatus: null,
          newStatus: resident.status,
          note: dto.note ?? 'Thêm nhân khẩu mới',
          changedById: userId,
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'RESIDENT_CHANGE',
          entityType: 'Resident',
          entityId: resident.id,
          details: `Thêm nhân khẩu "${resident.fullName}" vào căn hộ ${household.apartmentCode} (${resident.status})`,
        },
        tx,
      );

      return resident;
    });
  }

  async update(id: number, dto: UpdateResidentDto, userId: number) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: {
        id: true,
        householdId: true,
        cccd: true,
        status: true,
        fullName: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhân khẩu với ID ${id}`);
    }

    if (
      dto.householdId !== undefined &&
      dto.householdId !== existing.householdId
    ) {
      const household = await this.prisma.household.findUnique({
        where: { id: dto.householdId },
        select: { id: true },
      });

      if (!household) {
        throw new NotFoundException(
          `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
        );
      }
    }

    if (dto.cccd !== undefined && dto.cccd !== existing.cccd) {
      const duplicateCccd = await this.prisma.resident.findUnique({
        where: { cccd: dto.cccd },
        select: { id: true },
      });

      if (duplicateCccd) {
        throw new ConflictException(
          `Số CCCD "${dto.cccd}" đã tồn tại trong hệ thống`,
        );
      }
    }

    const { dob, tempResidenceEndDate, ...rest } = dto;
    const statusChanged =
      dto.status !== undefined && dto.status !== existing.status;
    const householdChanged =
      dto.householdId !== undefined && dto.householdId !== existing.householdId;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.resident.update({
        where: { id },
        data: {
          ...rest,
          ...(dob !== undefined && { dob: new Date(dob) }),
          ...(tempResidenceEndDate !== undefined && {
            tempResidenceEndDate: tempResidenceEndDate
              ? new Date(tempResidenceEndDate)
              : null,
          }),
        },
        include: {
          household: {
            select: HOUSEHOLD_SELECT,
          },
        },
      });

      if (statusChanged || householdChanged) {
        const changeNote =
          dto.note ??
          (householdChanged
            ? `Chuyển từ hộ ID ${existing.householdId} sang căn hộ ${updated.household.apartmentCode}`
            : `Thay đổi trạng thái từ ${existing.status} sang ${updated.status}`);

        await tx.residentHistory.create({
          data: {
            residentId: id,
            householdId: updated.householdId,
            oldStatus: existing.status,
            newStatus: updated.status,
            note: changeNote,
            changedById: userId,
          },
        });

        await this.auditLogsService.logAction(
          {
            userId,
            action: 'RESIDENT_CHANGE',
            entityType: 'Resident',
            entityId: id,
            details: `Cập nhật biến động nhân khẩu "${updated.fullName}" (${updated.household.apartmentCode}): ${changeNote}`,
          },
          tx,
        );
      }

      return updated;
    });
  }

  async updateStatus(
    id: number,
    dto: UpdateResidentStatusDto,
    userId: number,
  ) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: {
        id: true,
        householdId: true,
        status: true,
        fullName: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhân khẩu với ID ${id}`);
    }

    const tempEndDateData =
      dto.tempResidenceEndDate !== undefined
        ? {
            tempResidenceEndDate: dto.tempResidenceEndDate
              ? new Date(dto.tempResidenceEndDate)
              : null,
          }
        : dto.status !== ResidentStatus.TAM_TRU
          ? { tempResidenceEndDate: null }
          : {};

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.resident.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.note !== undefined && { note: dto.note }),
          ...tempEndDateData,
        },
        include: {
          household: {
            select: HOUSEHOLD_SELECT,
          },
        },
      });

      await tx.residentHistory.create({
        data: {
          residentId: id,
          householdId: existing.householdId,
          oldStatus: existing.status,
          newStatus: dto.status,
          note: dto.note ?? null,
          changedById: userId,
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'RESIDENT_CHANGE',
          entityType: 'Resident',
          entityId: id,
          details: `Khai báo biến động nhân khẩu "${updated.fullName}" (${updated.household.apartmentCode}): ${existing.status} -> ${dto.status}${dto.note ? ` (${dto.note})` : ''}`,
        },
        tx,
      );

      return updated;
    });
  }

  async getHistory(id: number) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhân khẩu với ID ${id}`);
    }

    return this.prisma.residentHistory.findMany({
      where: { residentId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        changedBy: {
          select: {
            id: true,
            username: true,
            fullName: true,
          },
        },
      },
    });
  }

  async remove(id: number) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhân khẩu với ID ${id}`);
    }

    return this.prisma.resident.delete({
      where: { id },
    });
  }
}
