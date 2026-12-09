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

const USER_WITH_TENANT_SELECT = {
  id: true,
  username: true,
  fullName: true,
  phone: true,
  role: true,
  isActive: true,
  tenantId: true,
  createdAt: true,
  tenant: {
    select: {
      id: true,
      fullName: true,
      cccd: true,
      phone: true,
      room: {
        select: {
          id: true,
          roomCode: true,
          address: true,
          floor: true,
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
        { tenant: { fullName: { contains: keyword } } },
        { tenant: { room: { roomCode: { contains: keyword } } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: USER_WITH_TENANT_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async assign(dto: AssignUserDto, adminId: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: dto.tenantId },
      include: {
        room: {
          select: { roomCode: true },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException(
        `Không tìm thấy hồ sơ khách thuê với ID ${dto.tenantId}`,
      );
    }

    const existingTenantOwner = await this.prisma.user.findFirst({
      where: { tenantId: dto.tenantId },
      select: { id: true, username: true },
    });

    if (
      existingTenantOwner &&
      (!dto.userId || existingTenantOwner.id !== dto.userId)
    ) {
      throw new ConflictException(
        `Hồ sơ khách thuê "${tenant.fullName}" đã được liên kết với tài khoản "${existingTenantOwner.username}"`,
      );
    }

    if (dto.userId !== undefined) {
      const targetUser = await this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, username: true, role: true, tenantId: true },
      });

      if (!targetUser) {
        throw new NotFoundException(
          `Không tìm thấy tài khoản với ID ${dto.userId}`,
        );
      }

      if (targetUser.role !== Role.TENANT) {
        throw new BadRequestException(
          'Chỉ có thể liên kết hồ sơ khách thuê với tài khoản có vai trò TENANT',
        );
      }

      if (targetUser.tenantId !== null && targetUser.tenantId !== dto.tenantId) {
        throw new ConflictException(
          `Tài khoản "${targetUser.username}" đã được liên kết với một hồ sơ khách thuê khác`,
        );
      }

      return this.prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: dto.userId },
          data: { tenantId: dto.tenantId },
          select: USER_WITH_TENANT_SELECT,
        });

        await this.auditLogsService.logAction(
          {
            userId: adminId,
            action: 'ASSIGN_USER_TENANT',
            entityType: 'User',
            entityId: updated.id,
            details: `Liên kết tài khoản "${updated.username}" với khách thuê "${tenant.fullName}" (Phòng ${tenant.room.roomCode})`,
          },
          tx,
        );

        return updated;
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
          fullName: dto.fullName ?? tenant.fullName,
          phone: dto.phone ?? tenant.phone,
          role: Role.TENANT,
          isActive: true,
          tenantId: dto.tenantId,
        },
        select: USER_WITH_TENANT_SELECT,
      });

      await this.auditLogsService.logAction(
        {
          userId: adminId,
          action: 'CREATE_TENANT_ACCOUNT',
          entityType: 'User',
          entityId: created.id,
          details: `Cấp tài khoản "${created.username}" cho khách thuê "${tenant.fullName}" (Phòng ${tenant.room.roomCode})`,
        },
        tx,
      );

      return created;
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
        select: USER_WITH_TENANT_SELECT,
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

      return updated;
    });
  }
}
