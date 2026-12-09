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
import { UpdateRoomDto } from './dto/update-room.dto';

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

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

    const [items, total, totalRooms, availableCount, rentedCount] =
      await this.prisma.$transaction([
        this.prisma.room.findMany({
          where,
          skip: query.skip,
          take: query.limit,
          orderBy: [{ floor: 'asc' }, { roomCode: 'asc' }],
        }),
        this.prisma.room.count({ where }),
        this.prisma.room.count(),
        this.prisma.room.count({ where: { status: RoomStatus.CON_TRONG } }),
        this.prisma.room.count({ where: { status: RoomStatus.DA_CHO_THUE } }),
      ]);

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

  async findOne(id: number) {
    const room = await this.prisma.room.findUnique({
      where: { id },
    });

    if (!room) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${id}`);
    }

    return room;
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
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${id}`);
    }

    if (existing.status === RoomStatus.DA_CHO_THUE) {
      throw new BadRequestException(
        'Không thể xóa phòng đang cho thuê. Vui lòng chuyển trạng thái về Còn trống trước khi xóa',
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
