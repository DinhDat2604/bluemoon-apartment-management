import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InvoiceStatus,
  Prisma,
  RoomStatus,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { PrepareInvoiceDto } from './dto/prepare-invoice.dto';
import { QueryInvoicesDto } from './dto/query-invoices.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';

const INVOICE_INCLUDE = {
  room: {
    select: {
      id: true,
      roomCode: true,
      address: true,
      floor: true,
      basePrice: true,
      status: true,
      tenants: {
        where: { isActive: true, isPrimary: true },
        take: 1,
        select: {
          id: true,
          fullName: true,
          phone: true,
          cccd: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private parseFixedDetails(raw: string | null) {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private formatInvoice<
    T extends {
      room: {
        id: number;
        roomCode: string;
        address: string;
        floor: number;
        basePrice: Prisma.Decimal;
        status: RoomStatus;
        tenants: Array<{
          id: number;
          fullName: string;
          phone: string;
          cccd: string;
        }>;
      };
      fixedFeeDetails: string | null;
    },
  >(invoice: T) {
    const { tenants, ...roomInfo } = invoice.room;
    const primaryTenant = tenants[0] ?? null;
    return {
      ...invoice,
      room: {
        ...roomInfo,
        basePrice: Number(roomInfo.basePrice),
      },
      primaryTenant,
      fixedFeeItems: this.parseFixedDetails(invoice.fixedFeeDetails),
    };
  }

  async findAll(query: QueryInvoicesDto) {
    const periodWhere: Prisma.InvoiceWhereInput = {};

    if (query.month !== undefined) {
      periodWhere.month = query.month;
    }
    if (query.year !== undefined) {
      periodWhere.year = query.year;
    }
    if (query.roomId !== undefined) {
      periodWhere.roomId = query.roomId;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      periodWhere.OR = [
        { invoiceCode: { contains: keyword } },
        { room: { roomCode: { contains: keyword } } },
      ];
    }

    const where: Prisma.InvoiceWhereInput = {
      ...periodWhere,
      ...(query.status !== undefined && { status: query.status }),
    };

    const [
      rawItems,
      total,
      totalInvoices,
      paidCount,
      unpaidCount,
      expectedAgg,
      collectedAgg,
      debtAgg,
    ] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
        include: INVOICE_INCLUDE,
      }),
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({ where: periodWhere }),
      this.prisma.invoice.count({
        where: { ...periodWhere, status: InvoiceStatus.DA_THANH_TOAN },
      }),
      this.prisma.invoice.count({
        where: { ...periodWhere, status: InvoiceStatus.CHUA_THANH_TOAN },
      }),
      this.prisma.invoice.aggregate({
        where: periodWhere,
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { ...periodWhere, status: InvoiceStatus.DA_THANH_TOAN },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { ...periodWhere, status: InvoiceStatus.CHUA_THANH_TOAN },
        _sum: { totalAmount: true },
      }),
    ]);

    const items = rawItems.map((inv) => this.formatInvoice(inv));
    const paginated = createPaginatedResponse(items, total, query);

    return {
      ...paginated,
      summary: {
        totalInvoices,
        paidCount,
        unpaidCount,
        totalExpected: Number(expectedAgg._sum.totalAmount ?? 0),
        totalCollected: Number(collectedAgg._sum.totalAmount ?? 0),
        totalDebt: Number(debtAgg._sum.totalAmount ?? 0),
      },
    };
  }

  async prepare(dto: PrepareInvoiceDto) {
    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: {
        id: true,
        roomCode: true,
        address: true,
        floor: true,
        basePrice: true,
        status: true,
      },
    });

    if (!room) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${dto.roomId}`);
    }

    if (room.status !== RoomStatus.DA_CHO_THUE) {
      throw new BadRequestException('Phòng đang trống, không thể lập hóa đơn');
    }

    const [existingInvoice, prevInvoice, feeConfigs] =
      await this.prisma.$transaction([
        this.prisma.invoice.findUnique({
          where: {
            roomId_month_year: {
              roomId: dto.roomId,
              month: dto.month,
              year: dto.year,
            },
          },
          select: { id: true, invoiceCode: true },
        }),
        this.prisma.invoice.findFirst({
          where: {
            roomId: dto.roomId,
            OR: [
              { year: { lt: dto.year } },
              { year: dto.year, month: { lt: dto.month } },
            ],
          },
          orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            month: true,
            year: true,
            electricNew: true,
            waterNew: true,
          },
        }),
        this.prisma.feeConfig.findMany({
          orderBy: [{ isFixedMonthly: 'asc' }, { id: 'asc' }],
        }),
      ]);

    const electricConfig = feeConfigs.find((c) => c.code === 'DIEN');
    const waterConfig = feeConfigs.find((c) => c.code === 'NUOC');
    const fixedFees = feeConfigs
      .filter((c) => c.isFixedMonthly)
      .map((c) => ({
        code: c.code,
        name: c.name,
        unit: c.unit,
        unitPrice: Number(c.unitPrice),
      }));

    const fixedFeeTotal = fixedFees.reduce((sum, f) => sum + f.unitPrice, 0);

    return {
      room: {
        ...room,
        basePrice: Number(room.basePrice),
      },
      month: dto.month,
      year: dto.year,
      alreadyExists: Boolean(existingInvoice),
      existingInvoiceId: existingInvoice?.id ?? null,
      existingInvoiceCode: existingInvoice?.invoiceCode ?? null,
      previousPeriod: prevInvoice
        ? { month: prevInvoice.month, year: prevInvoice.year }
        : null,
      electricOld: prevInvoice ? prevInvoice.electricNew : 0,
      waterOld: prevInvoice ? prevInvoice.waterNew : 0,
      electricUnitPrice: Number(electricConfig?.unitPrice ?? 0),
      waterUnitPrice: Number(waterConfig?.unitPrice ?? 0),
      fixedFeeTotal,
      fixedFees,
    };
  }

  async findOne(id: number) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: INVOICE_INCLUDE,
    });

    if (!invoice) {
      throw new NotFoundException(`Không tìm thấy hóa đơn với ID ${id}`);
    }

    return this.formatInvoice(invoice);
  }

  async create(dto: CreateInvoiceDto, userId: number) {
    if (dto.electricNew < dto.electricOld) {
      throw new BadRequestException(
        `Chỉ số điện mới (${dto.electricNew}) không được nhỏ hơn chỉ số điện cũ (${dto.electricOld})`,
      );
    }

    if (dto.waterNew < dto.waterOld) {
      throw new BadRequestException(
        `Chỉ số nước mới (${dto.waterNew}) không được nhỏ hơn chỉ số nước cũ (${dto.waterOld})`,
      );
    }

    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: { id: true, roomCode: true, basePrice: true, status: true },
    });

    if (!room) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${dto.roomId}`);
    }

    if (room.status !== RoomStatus.DA_CHO_THUE) {
      throw new BadRequestException('Phòng đang trống, không thể lập hóa đơn');
    }

    const existingPeriod = await this.prisma.invoice.findUnique({
      where: {
        roomId_month_year: {
          roomId: dto.roomId,
          month: dto.month,
          year: dto.year,
        },
      },
      select: { id: true },
    });

    if (existingPeriod) {
      throw new ConflictException(
        `Phòng ${room.roomCode} đã có hóa đơn cho kỳ tháng ${dto.month}/${dto.year}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const feeConfigs = await tx.feeConfig.findMany({
        orderBy: [{ isFixedMonthly: 'asc' }, { id: 'asc' }],
      });

      const electricConfig = feeConfigs.find((c) => c.code === 'DIEN');
      const waterConfig = feeConfigs.find((c) => c.code === 'NUOC');

      const fixedFeesSnapshot = feeConfigs
        .filter((c) => c.isFixedMonthly)
        .map((c) => ({
          code: c.code,
          name: c.name,
          unit: c.unit,
          unitPrice: Number(c.unitPrice),
        }));

      const roomPrice = Number(room.basePrice);
      const electricUnitPrice = Number(electricConfig?.unitPrice ?? 0);
      const waterUnitPrice = Number(waterConfig?.unitPrice ?? 0);

      const electricUsage = dto.electricNew - dto.electricOld;
      const electricTotal = electricUsage * electricUnitPrice;
      const waterUsage = dto.waterNew - dto.waterOld;
      const waterTotal = waterUsage * waterUnitPrice;

      const fixedFeeTotal = fixedFeesSnapshot.reduce(
        (sum, f) => sum + f.unitPrice,
        0,
      );
      const fixedFeeDetails = JSON.stringify(fixedFeesSnapshot);
      const totalAmount =
        roomPrice + electricTotal + waterTotal + fixedFeeTotal;

      const invoiceCode = `HD-${dto.year}${String(dto.month).padStart(2, '0')}-${room.roomCode}`;

      const created = await tx.invoice.create({
        data: {
          invoiceCode,
          roomId: dto.roomId,
          month: dto.month,
          year: dto.year,
          roomPrice,
          electricOld: dto.electricOld,
          electricNew: dto.electricNew,
          electricUsage,
          electricUnitPrice,
          electricTotal,
          waterOld: dto.waterOld,
          waterNew: dto.waterNew,
          waterUsage,
          waterUnitPrice,
          waterTotal,
          fixedFeeTotal,
          fixedFeeDetails,
          totalAmount,
          dueDate: new Date(dto.dueDate),
          status: InvoiceStatus.CHUA_THANH_TOAN,
        },
        include: INVOICE_INCLUDE,
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_INVOICE',
          entityType: 'Invoice',
          entityId: created.id,
          details: `Lập hóa đơn ${invoiceCode} cho phòng ${room.roomCode} (kỳ ${dto.month}/${dto.year}): tổng ${totalAmount.toLocaleString('vi-VN')}đ`,
        },
        tx,
      );

      return this.formatInvoice(created);
    });
  }

  async update(id: number, dto: UpdateInvoiceDto, userId: number) {
    const existing = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        room: { select: { roomCode: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy hóa đơn với ID ${id}`);
    }

    if (existing.status === InvoiceStatus.DA_THANH_TOAN) {
      throw new BadRequestException(
        'Hóa đơn đã thanh toán, không thể chỉnh sửa',
      );
    }

    const electricOld = dto.electricOld ?? existing.electricOld;
    const electricNew = dto.electricNew ?? existing.electricNew;
    const waterOld = dto.waterOld ?? existing.waterOld;
    const waterNew = dto.waterNew ?? existing.waterNew;

    if (electricNew < electricOld) {
      throw new BadRequestException(
        `Chỉ số điện mới (${electricNew}) không được nhỏ hơn chỉ số điện cũ (${electricOld})`,
      );
    }

    if (waterNew < waterOld) {
      throw new BadRequestException(
        `Chỉ số nước mới (${waterNew}) không được nhỏ hơn chỉ số nước cũ (${waterOld})`,
      );
    }

    const electricUsage = electricNew - electricOld;
    const electricTotal = electricUsage * Number(existing.electricUnitPrice);
    const waterUsage = waterNew - waterOld;
    const waterTotal = waterUsage * Number(existing.waterUnitPrice);
    const totalAmount =
      Number(existing.roomPrice) +
      electricTotal +
      waterTotal +
      Number(existing.fixedFeeTotal);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.update({
        where: { id },
        data: {
          electricOld,
          electricNew,
          electricUsage,
          electricTotal,
          waterOld,
          waterNew,
          waterUsage,
          waterTotal,
          totalAmount,
          ...(dto.dueDate !== undefined && { dueDate: new Date(dto.dueDate) }),
        },
        include: INVOICE_INCLUDE,
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_INVOICE',
          entityType: 'Invoice',
          entityId: id,
          details: `Cập nhật chỉ số hóa đơn ${existing.invoiceCode} (${existing.room.roomCode}): tổng tiền ${totalAmount.toLocaleString('vi-VN')}đ`,
        },
        tx,
      );

      return this.formatInvoice(updated);
    });
  }

  async pay(id: number, dto: PayInvoiceDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({
        where: { id },
        include: {
          room: { select: { roomCode: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException(`Không tìm thấy hóa đơn với ID ${id}`);
      }

      if (existing.status === InvoiceStatus.DA_THANH_TOAN) {
        throw new BadRequestException(
          'Hóa đơn này đã được thanh toán trước đó',
        );
      }

      const paid = await tx.invoice.update({
        where: { id },
        data: {
          status: InvoiceStatus.DA_THANH_TOAN,
          paymentMethod: dto.paymentMethod,
          paidAt: new Date(),
        },
        include: INVOICE_INCLUDE,
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'PAY_INVOICE',
          entityType: 'Invoice',
          entityId: id,
          details: `Xác nhận thu tiền hóa đơn ${existing.invoiceCode} (${existing.room.roomCode}): ${Number(existing.totalAmount).toLocaleString('vi-VN')}đ (${dto.paymentMethod})`,
        },
        tx,
      );

      return this.formatInvoice(paid);
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        room: { select: { roomCode: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy hóa đơn với ID ${id}`);
    }

    if (existing.status === InvoiceStatus.DA_THANH_TOAN) {
      throw new BadRequestException('Hóa đơn đã thanh toán, không thể xóa');
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.invoice.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_INVOICE',
          entityType: 'Invoice',
          entityId: id,
          details: `Xóa hóa đơn ${existing.invoiceCode} (${existing.room.roomCode})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
