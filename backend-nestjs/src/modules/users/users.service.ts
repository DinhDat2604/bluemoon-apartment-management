import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma, Role } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AssignUserDto } from './dto/assign-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';

const USER_WITH_RESIDENT_SELECT = {
  id: true,
  username: true,
  fullName: true,
  phone: true,
  role: true,
  isActive: true,
  residentId: true,
  createdAt: true,
  resident: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      phone: true,
      householdId: true,
      household: {
        select: {
          id: true,
          householdCode: true,
          headName: true,
          type: true,
          apartment: {
            select: {
              id: true,
              apartmentCode: true,
              floor: true,
              area: true,
            },
          },
        },
      },
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatUserItem<
    T extends {
      resident: {
        id: number;
        fullName: string;
        cccd: string;
        phone: string | null;
        householdId: number;
        household: {
          id: number;
          householdCode: string;
          headName: string;
          type: string;
          apartment: {
            id: number;
            apartmentCode: string;
            floor: number;
            area: Prisma.Decimal;
          };
        };
      } | null;
    },
  >(user: T) {
    if (!user.resident) return user;
    return {
      ...user,
      resident: {
        ...user.resident,
        household: {
          ...user.resident.household,
          apartment: {
            ...user.resident.household.apartment,
            area: Number(user.resident.household.apartment.area),
          },
        },
      },
    };
  }

  async findAll(query: QueryUsersDto) {
    const where: Prisma.UserWhereInput = {};

    if (query.role !== undefined) {
      where.role = query.role;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { username: { contains: keyword } },
        { fullName: { contains: keyword } },
        { phone: { contains: keyword } },
        { resident: { fullName: { contains: keyword } } },
        {
          resident: {
            household: { apartment: { apartmentCode: { contains: keyword } } },
          },
        },
      ];
    }

    const [rawItems, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: USER_WITH_RESIDENT_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    const items = rawItems.map((u) => this.formatUserItem(u));
    return createPaginatedResponse(items, total, query);
  }

  async assign(dto: AssignUserDto, adminId: number) {
    const resident = await this.prisma.resident.findUnique({
      where: { id: dto.residentId },
      include: {
        household: {
          select: {
            householdCode: true,
            apartment: { select: { apartmentCode: true } },
          },
        },
      },
    });

    if (!resident) {
      throw new NotFoundException(
        `Không tìm thấy hồ sơ cư dân với ID ${dto.residentId}`,
      );
    }

    const existingOwner = await this.prisma.user.findFirst({
      where: { residentId: dto.residentId },
      select: { id: true, username: true },
    });

    if (existingOwner && (!dto.userId || existingOwner.id !== dto.userId)) {
      throw new ConflictException(
        `Hồ sơ cư dân "${resident.fullName}" đã được liên kết với tài khoản "${existingOwner.username}"`,
      );
    }

    const apartmentCode = resident.household.apartment.apartmentCode;

    if (dto.userId !== undefined) {
      const targetUser = await this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, username: true, role: true, residentId: true },
      });

      if (!targetUser) {
        throw new NotFoundException(
          `Không tìm thấy tài khoản với ID ${dto.userId}`,
        );
      }

      if (targetUser.role !== Role.RESIDENT) {
        throw new BadRequestException(
          'Chỉ có thể liên kết hồ sơ cư dân với tài khoản có vai trò RESIDENT',
        );
      }

      if (
        targetUser.residentId !== null &&
        targetUser.residentId !== dto.residentId
      ) {
        throw new ConflictException(
          `Tài khoản "${targetUser.username}" đã được liên kết với một hồ sơ cư dân khác`,
        );
      }

      return this.prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: dto.userId },
          data: { residentId: dto.residentId },
          select: USER_WITH_RESIDENT_SELECT,
        });

        await this.auditLogsService.logAction(
          {
            userId: adminId,
            action: 'ASSIGN_USER_RESIDENT',
            entityType: 'User',
            entityId: updated.id,
            details: `Liên kết tài khoản "${updated.username}" với cư dân "${resident.fullName}" (Căn hộ ${apartmentCode})`,
          },
          tx,
        );

        return this.formatUserItem(updated);
      });
    }

    if (!dto.username || !dto.password) {
      throw new BadRequestException(
        'Vui lòng chọn tài khoản có sẵn (userId) hoặc nhập đầy đủ username và password để tạo mới',
      );
    }

    const duplicateUsername = await this.prisma.user.findUnique({
      where: { username: dto.username },
      select: { id: true },
    });

    if (duplicateUsername) {
      throw new ConflictException('Tên đăng nhập đã tồn tại');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username: dto.username!,
          passwordHash,
          fullName: dto.fullName ?? resident.fullName,
          phone: dto.phone ?? resident.phone,
          role: Role.RESIDENT,
          isActive: true,
          residentId: dto.residentId,
        },
        select: USER_WITH_RESIDENT_SELECT,
      });

      await this.auditLogsService.logAction(
        {
          userId: adminId,
          action: 'CREATE_RESIDENT_ACCOUNT',
          entityType: 'User',
          entityId: created.id,
          details: `Cấp tài khoản "${created.username}" cho cư dân "${resident.fullName}" (Căn hộ ${apartmentCode})`,
        },
        tx,
      );

      return this.formatUserItem(created);
    });
  }

  async toggleActive(id: number, adminId: number) {
    if (id === adminId) {
      throw new BadRequestException(
        'Không thể tự khóa tài khoản đang đăng nhập',
      );
    }

    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, isActive: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài khoản với ID ${id}`);
    }

    const nextIsActive = !existing.isActive;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { isActive: nextIsActive },
        select: USER_WITH_RESIDENT_SELECT,
      });

      await this.auditLogsService.logAction(
        {
          userId: adminId,
          action: 'TOGGLE_USER_ACTIVE',
          entityType: 'User',
          entityId: id,
          details: `${nextIsActive ? 'Mở khóa' : 'Khóa'} tài khoản "${existing.username}"`,
        },
        tx,
      );

      return this.formatUserItem(updated);
    });
  }
}
