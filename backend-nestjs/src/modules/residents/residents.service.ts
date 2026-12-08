import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ResidentStatus } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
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
  constructor(private readonly prisma: PrismaService) {}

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

  async create(dto: CreateResidentDto) {
    const household = await this.prisma.household.findUnique({
      where: { id: dto.householdId },
      select: { id: true },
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

    return this.prisma.resident.create({
      data: {
        householdId: dto.householdId,
        fullName: dto.fullName,
        dob: new Date(dto.dob),
        cccd: dto.cccd,
        gender: dto.gender,
        relationship: dto.relationship,
        status: dto.status ?? ResidentStatus.THUONG_TRU,
        note: dto.note,
      },
      include: {
        household: {
          select: HOUSEHOLD_SELECT,
        },
      },
    });
  }

  async update(id: number, dto: UpdateResidentDto) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: { id: true, householdId: true, cccd: true },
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

    const { dob, ...rest } = dto;
    return this.prisma.resident.update({
      where: { id },
      data: {
        ...rest,
        ...(dob !== undefined && { dob: new Date(dob) }),
      },
      include: {
        household: {
          select: HOUSEHOLD_SELECT,
        },
      },
    });
  }

  async updateStatus(id: number, dto: UpdateResidentStatusDto) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhân khẩu với ID ${id}`);
    }

    return this.prisma.resident.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.note !== undefined && { note: dto.note }),
      },
      include: {
        household: {
          select: HOUSEHOLD_SELECT,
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
