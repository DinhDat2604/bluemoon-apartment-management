import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoomStatus } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { QueryRoomDto } from './dto/query-room.dto';
import { QueryVisualMapDto } from './dto/query-visual-map.dto';
import { UpdateRoomDto } from './dto/update-room.dto';

const ACTIVE_TENANT_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  backupPhone: true,
  cccd: true,
  permanentAddress: true,
  isPrimary: true,
  startDate: true,
} as const;

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatRoomWithTenants<
    T extends {
      tenants: Array<{
        id: number;
        fullName: string;
        phone: string;
        cccd: string;
        isPrimary: boolean;
        startDate: Date;
      }>;
    },
  >(room: T, includeTenants = false) {
    const { tenants, ...roomInfo } = room;
    const primary = tenants.find((t) => t.isPrimary) ?? null;

    return {
      ...roomInfo,
      primaryTenant: primary
        ? {
            id: primary.id,
            fullName: primary.fullName,
            phone: primary.phone,
            cccd: primary.cccd,
          }
        : null,
      activeTenantsCount: tenants.length,
      ...(includeTenants ? { activeTenants: tenants } : {}),
    };
  }

  async findAll(query: QueryRoomDto) {
    const where: Prisma.RoomWhereInput = {};

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { roomCode: { contains: keyword } },
        { address: { contains: keyword } },
      ];
    }

    const [rawItems, total, totalRooms, availableCount, rentedCount] =
      await this.prisma.$transaction([
        this.prisma.room.findMany({
          where,
          skip: query.skip,
          take: query.limit,
          orderBy: [{ floor: 'asc' }, { roomCode: 'asc' }],
          include: {
            tenants: {
              where: { isActive: true },
              orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
              select: ACTIVE_TENANT_SELECT,
            },
          },
        }),
        this.prisma.room.count({ where }),
        this.prisma.room.count(),
        this.prisma.room.count({ where: { status: RoomStatus.CON_TRONG } }),
        this.prisma.room.count({ where: { status: RoomStatus.DA_CHO_THUE } }),
      ]);

    const items = rawItems.map((room) => this.formatRoomWithTenants(room));
    const paginated = createPaginatedResponse(items, total, query);

    return {
      ...paginated,
      total: paginated.meta.total,
      page: paginated.meta.page,
      limit: paginated.meta.limit,
      totalRooms,
      availableCount,
      rentedCount,
    };
  }

  async getVisualMap(query: QueryVisualMapDto) {
    const where: Prisma.RoomWhereInput = {};

    const addressFilter = query.address?.trim();
    if (addressFilter) {
      where.address = { contains: addressFilter };
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const rooms = await this.prisma.room.findMany({
      where,
      orderBy: [{ address: 'asc' }, { floor: 'asc' }, { roomCode: 'asc' }],
      include: {
        tenants: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          select: ACTIVE_TENANT_SELECT,
        },
        invoices: {
          take: 1,
          orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
          select: { status: true },
        },
      },
    });

    const addressGroups = new Map<string, typeof rooms>();
    for (const room of rooms) {
      const existing = addressGroups.get(room.address) ?? [];
      existing.push(room);
      addressGroups.set(room.address, existing);
    }

    const sortedAddresses = Array.from(addressGroups.keys()).sort((a, b) =>
      a.localeCompare(b, 'vi'),
    );

    return sortedAddresses.map((address) => {
      const addressRooms = addressGroups.get(address)!;
      const totalRooms = addressRooms.length;
      const availableCount = addressRooms.filter(
        (r) => r.status === RoomStatus.CON_TRONG,
      ).length;
      const rentedCount = addressRooms.filter(
        (r) => r.status === RoomStatus.DA_CHO_THUE,
      ).length;

      const floorGroups = new Map<number, typeof rooms>();
      for (const room of addressRooms) {
        const floorList = floorGroups.get(room.floor) ?? [];
        floorList.push(room);
        floorGroups.set(room.floor, floorList);
      }

      const sortedFloors = Array.from(floorGroups.keys()).sort((a, b) => a - b);

      const floors = sortedFloors.map((floor) => {
        const floorRooms = floorGroups
          .get(floor)!
          .slice()
          .sort((a, b) => a.roomCode.localeCompare(b.roomCode, 'vi'))
          .map((room) => {
            const primary = room.tenants.find((t) => t.isPrimary) ?? null;
            return {
              id: room.id,
              roomCode: room.roomCode,
              address: room.address,
              floor: room.floor,
              basePrice: Number(room.basePrice),
              status: room.status,
              latestBillStatus: room.invoices[0]?.status ?? null,
              activeTenantsCount: room.tenants.length,
              primaryTenant: primary
                ? {
                    id: primary.id,
                    fullName: primary.fullName,
                    phone: primary.phone,
                    cccd: primary.cccd,
                  }
                : null,
              tenants: room.tenants,
            };
          });

        return {
          floor,
          rooms: floorRooms,
        };
      });

      return {
        address,
        totalRooms,
        availableCount,
        rentedCount,
        floors,
      };
    });
  }

  async findOne(id: number) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        tenants: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          select: ACTIVE_TENANT_SELECT,
        },
        invoices: {
          take: 1,
          orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
          select: { status: true },
        },
      },
    });

    if (!room) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${id}`);
    }

    return this.formatRoomWithTenants(room, true);
  }

  async create(dto: CreateRoomDto, userId: number) {
    const existing = await this.prisma.room.findUnique({
      where: { roomCode: dto.roomCode },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Mã phòng "${dto.roomCode}" đã tồn tại trong hệ thống`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.room.create({
        data: {
          roomCode: dto.roomCode,
          address: dto.address,
          floor: dto.floor,
          basePrice: dto.basePrice,
          status: dto.status ?? RoomStatus.CON_TRONG,
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_ROOM',
          entityType: 'Room',
          entityId: created.id,
          details: `Thêm phòng mới ${created.roomCode} (${created.address}, Tầng ${created.floor}, giá ${dto.basePrice.toLocaleString('vi-VN')}đ)`,
        },
        tx,
      );

      return created;
    });
  }

  async update(id: number, dto: UpdateRoomDto, userId: number) {
    const existing = await this.prisma.room.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${id}`);
    }

    if (dto.roomCode !== undefined && dto.roomCode !== existing.roomCode) {
      const duplicate = await this.prisma.room.findFirst({
        where: {
          roomCode: dto.roomCode,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          `Mã phòng "${dto.roomCode}" đã tồn tại trong hệ thống`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.room.update({
        where: { id },
        data: {
          ...(dto.roomCode !== undefined && { roomCode: dto.roomCode }),
          ...(dto.address !== undefined && { address: dto.address }),
          ...(dto.floor !== undefined && { floor: dto.floor }),
          ...(dto.basePrice !== undefined && { basePrice: dto.basePrice }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_ROOM',
          entityType: 'Room',
          entityId: id,
          details: `Cập nhật thông tin phòng ${updated.roomCode} (${updated.address}, trạng thái: ${updated.status})`,
        },
        tx,
      );

      return updated;
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.room.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            tenants: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${id}`);
    }

    if (existing.status === RoomStatus.DA_CHO_THUE) {
      throw new BadRequestException(
        'Không thể xóa phòng đang cho thuê. Vui lòng chuyển trạng thái về Còn trống trước khi xóa',
      );
    }

    if (existing._count.tenants > 0) {
      throw new BadRequestException(
        'Không thể xóa phòng đang có hồ sơ khách thuê liên kết',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.room.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_ROOM',
          entityType: 'Room',
          entityId: id,
          details: `Xóa phòng ${existing.roomCode} (${existing.address})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
