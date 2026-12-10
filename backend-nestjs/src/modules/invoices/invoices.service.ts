import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApartmentStatus,
  InvoiceStatus,
  Prisma,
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
  apartment: {
    select: {
      id: true,
      apartmentCode: true,
      floor: true,
      area: true,
      status: true,
    },
  },
  household: {
    select: {
      id: true,
      householdCode: true,
      headName: true,
      phone: true,
      type: true,
      residents: {
        where: { isActive: true, isHead: true },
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

  private computeCondominiumFees(
    area: number,
    feeConfigs: Array<{
      code: string;
      name: string;
      unit: string;
      unitPrice: Prisma.Decimal;
      calcType: string;
      isFixedMonthly: boolean;
    }>,
  ) {
    const perM2Configs = feeConfigs.filter((c) => c.calcType === 'PER_M2');
    const electricConfig = feeConfigs.find((c) => c.code === 'DIEN');
    const waterConfig = feeConfigs.find((c) => c.code === 'NUOC');

    const perM2Fees = perM2Configs.map((c) => {
      const unitPrice = Number(c.unitPrice);
      return {
        code: c.code,
        name: c.name,
        unit: c.unit,
        unitPrice,
        calcType: c.calcType,
        amount: Math.round(area * unitPrice),
      };
    });

    const managementUnitPrice = perM2Configs.reduce(
      (sum, c) => sum + Number(c.unitPrice),
      0,
    );
    const managementFee = Math.round(area * managementUnitPrice);

    const fixedFees = feeConfigs
      .filter((c) => c.calcType === 'FIXED')
      .map((c) => {
        const unitPrice = Number(c.unitPrice);
        return {
          code: c.code,
          name: c.name,
          unit: c.unit,
          unitPrice,
          calcType: c.calcType,
          amount: unitPrice,
        };
      });

    const fixedFeeTotal = fixedFees.reduce((sum, f) => sum + f.amount, 0);

    return {
      managementUnitPrice,
      managementFee,
      perM2Fees,
      electricUnitPrice: Number(electricConfig?.unitPrice ?? 0),
      waterUnitPrice: Number(waterConfig?.unitPrice ?? 0),
      fixedFeeTotal,
      fixedFees,
    };
  }

  private formatInvoice<
    T extends {
      apartment: {
        id: number;
        apartmentCode: string;
        floor: number;
        area: Prisma.Decimal;
        status: ApartmentStatus;
      };
      household: {
        id: number;
        householdCode: string;
        headName: string;
        phone: string;
        type: string;
        residents: Array<{
          id: number;
          fullName: string;
          phone: string | null;
          cccd: string;
        }>;
      } | null;
      managementFee: Prisma.Decimal;
      areaSnapshot: Prisma.Decimal;
      electricUnitPrice: Prisma.Decimal;
      electricTotal: Prisma.Decimal;
      waterUnitPrice: Prisma.Decimal;
      waterTotal: Prisma.Decimal;
      fixedFeeTotal: Prisma.Decimal;
      totalAmount: Prisma.Decimal;
      fixedFeeDetails: string | null;
    },
  >(invoice: T) {
    const headResident = invoice.household?.residents[0] ?? null;
    const householdInfo = invoice.household
      ? {
          id: invoice.household.id,
          householdCode: invoice.household.householdCode,
          headName: invoice.household.headName,
          phone: invoice.household.phone,
          type: invoice.household.type,
        }
      : null;

    return {
      ...invoice,
      apartment: {
        ...invoice.apartment,
        area: Number(invoice.apartment.area),
      },
      household: householdInfo,
      headResident,
      managementFee: Number(invoice.managementFee),
      areaSnapshot: Number(invoice.areaSnapshot),
      electricUnitPrice: Number(invoice.electricUnitPrice),
      electricTotal: Number(invoice.electricTotal),
      waterUnitPrice: Number(invoice.waterUnitPrice),
      waterTotal: Number(invoice.waterTotal),
      fixedFeeTotal: Number(invoice.fixedFeeTotal),
      totalAmount: Number(invoice.totalAmount),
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
    if (query.apartmentId !== undefined) {
      periodWhere.apartmentId = query.apartmentId;
    }
    if (query.householdId !== undefined) {
      periodWhere.householdId = query.householdId;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      periodWhere.OR = [
        { invoiceCode: { contains: keyword } },
        { apartment: { apartmentCode: { contains: keyword } } },
        { household: { householdCode: { contains: keyword } } },
        { household: { headName: { contains: keyword } } },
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
    const apartment = await this.prisma.apartment.findUnique({
      where: { id: dto.apartmentId },
      include: {
        household: {
          select: {
            id: true,
            householdCode: true,
            headName: true,
            phone: true,
            type: true,
            isActive: true,
          },
        },
      },
    });

    if (!apartment) {
      throw new NotFoundException(
        `Không tìm thấy căn hộ với ID ${dto.apartmentId}`,
      );
    }

    if (
      apartment.status === ApartmentStatus.TRONG ||
      !apartment.household ||
      !apartment.household.isActive
    ) {
      throw new BadRequestException(
        `Căn hộ ${apartment.apartmentCode} đang trống hoặc chưa có hộ gia đình đang cư trú để lập hóa đơn`,
      );
    }

    const [existingInvoice, prevInvoice, feeConfigs] =
      await this.prisma.$transaction([
        this.prisma.invoice.findUnique({
          where: {
            apartmentId_month_year: {
              apartmentId: dto.apartmentId,
              month: dto.month,
              year: dto.year,
            },
          },
          select: { id: true, invoiceCode: true },
        }),
        this.prisma.invoice.findFirst({
          where: {
            apartmentId: dto.apartmentId,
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

    const areaSnapshot = Number(apartment.area);
    const fees = this.computeCondominiumFees(areaSnapshot, feeConfigs);

    return {
      apartment: {
        id: apartment.id,
        apartmentCode: apartment.apartmentCode,
        floor: apartment.floor,
        area: areaSnapshot,
        status: apartment.status,
      },
      household: apartment.household ?? null,
      areaSnapshot,
      managementUnitPrice: fees.managementUnitPrice,
      managementFee: fees.managementFee,
      perM2Fees: fees.perM2Fees,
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
      electricUnitPrice: fees.electricUnitPrice,
      waterUnitPrice: fees.waterUnitPrice,
      fixedFeeTotal: fees.fixedFeeTotal,
      fixedFees: fees.fixedFees,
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

    if (
      apartment.status === ApartmentStatus.TRONG ||
      !apartment.household ||
      !apartment.household.isActive
    ) {
      throw new BadRequestException(
        `Căn hộ ${apartment.apartmentCode} đang trống hoặc chưa có hộ gia đình đang cư trú, không thể lập hóa đơn`,
      );
    }

    const existingPeriod = await this.prisma.invoice.findUnique({
      where: {
        apartmentId_month_year: {
          apartmentId: dto.apartmentId,
          month: dto.month,
          year: dto.year,
        },
      },
      select: { id: true },
    });

    if (existingPeriod) {
      throw new ConflictException(
        `Căn hộ ${apartment.apartmentCode} đã có hóa đơn cho kỳ tháng ${dto.month}/${dto.year}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const feeConfigs = await tx.feeConfig.findMany({
        orderBy: [{ isFixedMonthly: 'asc' }, { id: 'asc' }],
      });

      const areaSnapshot = Number(apartment.area);
      const fees = this.computeCondominiumFees(areaSnapshot, feeConfigs);

      const electricUsage = dto.electricNew - dto.electricOld;
      const electricTotal = electricUsage * fees.electricUnitPrice;
      const waterUsage = dto.waterNew - dto.waterOld;
      const waterTotal = waterUsage * fees.waterUnitPrice;

      const fixedFeeDetails = JSON.stringify(fees.fixedFees);
      const totalAmount =
        fees.managementFee + electricTotal + waterTotal + fees.fixedFeeTotal;

      const invoiceCode = `HD-${dto.year}${String(dto.month).padStart(2, '0')}-${apartment.apartmentCode}`;

      const created = await tx.invoice.create({
        data: {
          invoiceCode,
          apartmentId: dto.apartmentId,
          householdId: apartment.household?.id ?? null,
          month: dto.month,
          year: dto.year,
          managementFee: fees.managementFee,
          areaSnapshot,
          electricOld: dto.electricOld,
          electricNew: dto.electricNew,
          electricUsage,
          electricUnitPrice: fees.electricUnitPrice,
          electricTotal,
          waterOld: dto.waterOld,
          waterNew: dto.waterNew,
          waterUsage,
          waterUnitPrice: fees.waterUnitPrice,
          waterTotal,
          fixedFeeTotal: fees.fixedFeeTotal,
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
          details: `Lập hóa đơn ${invoiceCode} cho căn hộ ${apartment.apartmentCode} (kỳ ${dto.month}/${dto.year}): tổng ${totalAmount.toLocaleString('vi-VN')}đ`,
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
        apartment: { select: { apartmentCode: true } },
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
      Number(existing.managementFee) +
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
          details: `Cập nhật chỉ số hóa đơn ${existing.invoiceCode} (${existing.apartment.apartmentCode}): tổng tiền ${totalAmount.toLocaleString('vi-VN')}đ`,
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
          apartment: { select: { apartmentCode: true } },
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
          details: `Xác nhận thu tiền hóa đơn ${existing.invoiceCode} (${existing.apartment.apartmentCode}): ${Number(existing.totalAmount).toLocaleString('vi-VN')}đ (${dto.paymentMethod})`,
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
        apartment: { select: { apartmentCode: true } },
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
          details: `Xóa hóa đơn ${existing.invoiceCode} (${existing.apartment.apartmentCode})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
