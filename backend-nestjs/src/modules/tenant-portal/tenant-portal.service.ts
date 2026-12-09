import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryMyInvoicesDto } from './dto/query-my-invoices.dto';

@Injectable()
export class TenantPortalService {
  constructor(private readonly prisma: PrismaService) {}

  private parseFixedDetails(raw: string | null) {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async getMyRoom(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        phone: true,
        role: true,
        tenantId: true,
        tenant: {
          select: {
            id: true,
            roomId: true,
            fullName: true,
            cccd: true,
            phone: true,
            backupPhone: true,
            permanentAddress: true,
            startDate: true,
            isPrimary: true,
            isActive: true,
            room: {
              select: {
                id: true,
                roomCode: true,
                address: true,
                floor: true,
                basePrice: true,
                status: true,
                tenants: {
                  where: { isActive: true },
                  orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
                  select: {
                    id: true,
                    fullName: true,
                    phone: true,
                    isPrimary: true,
                    startDate: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy thông tin người dùng');
    }

    if (!user.tenantId || !user.tenant) {
      return {
        linked: false,
        message: 'Tài khoản chưa được Chủ nhà liên kết với phòng nào',
        tenant: null,
        room: null,
        roommates: [],
      };
    }

    const { room, ...tenantInfo } = user.tenant;
    const { tenants: roommates, ...roomInfo } = room;

    return {
      linked: true,
      message: null,
      tenant: tenantInfo,
      room: {
        ...roomInfo,
        basePrice: Number(roomInfo.basePrice),
      },
      roommates,
    };
  }

  async getMyInvoices(userId: number, query: QueryMyInvoicesDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        tenantId: true,
        tenant: {
          select: {
            id: true,
            roomId: true,
            fullName: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy thông tin người dùng');
    }

    if (!user.tenantId || !user.tenant) {
      return {
        linked: false,
        message: 'Tài khoản chưa được Chủ nhà liên kết với phòng nào',
        items: [],
      };
    }

    const where: Prisma.InvoiceWhereInput = {
      roomId: user.tenant.roomId,
    };

    if (query.year !== undefined) {
      where.year = query.year;
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    const rawInvoices = await this.prisma.invoice.findMany({
      where,
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
      include: {
        room: {
          select: {
            id: true,
            roomCode: true,
            address: true,
            floor: true,
          },
        },
      },
    });

    const items = rawInvoices.map((inv) => ({
      ...inv,
      roomPrice: Number(inv.roomPrice),
      electricUnitPrice: Number(inv.electricUnitPrice),
      electricTotal: Number(inv.electricTotal),
      waterUnitPrice: Number(inv.waterUnitPrice),
      waterTotal: Number(inv.waterTotal),
      fixedFeeTotal: Number(inv.fixedFeeTotal),
      totalAmount: Number(inv.totalAmount),
      fixedFeeItems: this.parseFixedDetails(inv.fixedFeeDetails),
    }));

    return {
      linked: true,
      message: null,
      items,
    };
  }
}
