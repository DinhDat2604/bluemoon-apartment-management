import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateFeeConfigDto } from './dto/create-fee-config.dto';
import { UpdateFeeConfigDto } from './dto/update-fee-config.dto';

@Injectable()
export class FeeConfigsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  findAll() {
    return this.prisma.feeConfig.findMany({
      orderBy: [{ isFixedMonthly: 'asc' }, { id: 'asc' }],
    });
  }

  async create(dto: CreateFeeConfigDto, userId: number) {
    const existing = await this.prisma.feeConfig.findUnique({
      where: { code: dto.code },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Mã khoản thu "${dto.code}" đã tồn tại trong hệ thống`,
      );
    }

    const calcType =
      dto.calcType ?? (dto.isFixedMonthly ? 'FIXED' : 'METER');
    const isFixedMonthly =
      dto.isFixedMonthly ?? (calcType === 'PER_M2' || calcType === 'FIXED');

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.feeConfig.create({
        data: {
          code: dto.code,
          name: dto.name,
          unit: dto.unit,
          unitPrice: dto.unitPrice,
          calcType,
          isFixedMonthly,
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_FEE_CONFIG',
          entityType: 'FeeConfig',
          entityId: created.id,
          details: `Thêm danh mục đơn giá "${created.name}" (${created.code}): ${Number(created.unitPrice).toLocaleString('vi-VN')}đ/${created.unit}`,
        },
        tx,
      );

      return created;
    });
  }

  async update(id: number, dto: UpdateFeeConfigDto, userId: number) {
    const existing = await this.prisma.feeConfig.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy cấu hình đơn giá với ID ${id}`,
      );
    }

    if (dto.code !== undefined && dto.code !== existing.code) {
      const duplicate = await this.prisma.feeConfig.findFirst({
        where: {
          code: dto.code,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          `Mã khoản thu "${dto.code}" đã tồn tại trong hệ thống`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.feeConfig.update({
        where: { id },
        data: {
          ...(dto.code !== undefined && { code: dto.code }),
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.unit !== undefined && { unit: dto.unit }),
          ...(dto.unitPrice !== undefined && { unitPrice: dto.unitPrice }),
          ...(dto.calcType !== undefined && { calcType: dto.calcType }),
          ...(dto.isFixedMonthly !== undefined && {
            isFixedMonthly: dto.isFixedMonthly,
          }),
        },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_FEE_CONFIG',
          entityType: 'FeeConfig',
          entityId: id,
          details: `Cập nhật đơn giá "${updated.name}" (${updated.code}): ${Number(existing.unitPrice).toLocaleString('vi-VN')}đ -> ${Number(updated.unitPrice).toLocaleString('vi-VN')}đ/${updated.unit}`,
        },
        tx,
      );

      return updated;
    });
  }
}
