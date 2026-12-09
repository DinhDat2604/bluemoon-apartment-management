import { Injectable } from '@nestjs/common';
import { RoomStatus } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalRooms,
      availableRooms,
      rentedRooms,
      totalActiveTenants,
      availableRoomList,
    ] = await this.prisma.$transaction([
      this.prisma.room.count(),
      this.prisma.room.count({ where: { status: RoomStatus.CON_TRONG } }),
      this.prisma.room.count({ where: { status: RoomStatus.DA_CHO_THUE } }),
      this.prisma.tenant.count({ where: { isActive: true } }),
      this.prisma.room.findMany({
        where: { status: RoomStatus.CON_TRONG },
        orderBy: [{ floor: 'asc' }, { roomCode: 'asc' }],
        take: 10,
      }),
    ]);

    return {
      totalRooms,
      availableRooms,
      rentedRooms,
      totalActiveTenants,
      availableRoomList,
    };
  }
}
