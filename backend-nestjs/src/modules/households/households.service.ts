import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentStatus,
  Prisma,
  ResidentStatus,
} from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { QueryHouseholdDto } from './dto/query-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';

@Injectable()
export class HouseholdsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryHouseholdDto) {
    const where: Prisma.HouseholdWhereInput = {};

    if (query.floor !== undefined) {
      where.floor = query.floor;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { apartmentCode: { contains: keyword } },
        { ownerName: { contains: keyword } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.household.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
        include: {
          _count: {
            select: {
              residents: {
                where: { status: { not: ResidentStatus.CHUYEN_DI } },
              },
            },
          },
        },
      }),
      this.prisma.household.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async findOne(id: number) {
    const household = await this.prisma.household.findUnique({
      where: { id },
      include: {
        residents: {
          orderBy: { id: 'asc' },
        },
        feeRecords: {
          where: { status: PaymentStatus.CHUA_DONG },
          select: {
            amountDue: true,
            amountPaid: true,
          },
        },
      },
    });

    if (!household) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    const { feeRecords, ...householdData } = household;
    const unpaidAmount = feeRecords.reduce(
      (sum, record) => sum + (Number(record.amountDue) - Number(record.amountPaid)),
      0,
    );

    return {
      ...householdData,
      unpaidAmount,
    };
  }

  async create(dto: CreateHouseholdDto) {
    const existing = await this.prisma.household.findUnique({
      where: { apartmentCode: dto.apartmentCode },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
      );
    }

    return this.prisma.household.create({
      data: dto,
    });
  }

  async update(id: number, dto: UpdateHouseholdDto) {
    const existing = await this.prisma.household.findUnique({
      where: { id },
      select: { id: true, apartmentCode: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    if (dto.apartmentCode && dto.apartmentCode !== existing.apartmentCode) {
      const duplicate = await this.prisma.household.findUnique({
        where: { apartmentCode: dto.apartmentCode },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          `Mã căn hộ "${dto.apartmentCode}" đã tồn tại trong hệ thống`,
        );
      }
    }

    return this.prisma.household.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    const household = await this.prisma.household.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            residents: true,
            feeRecords: {
              where: { status: PaymentStatus.CHUA_DONG },
            },
          },
        },
      },
    });

    if (!household) {
      throw new NotFoundException(`Không tìm thấy hộ gia đình với ID ${id}`);
    }

    if (household._count.residents > 0) {
      throw new BadRequestException(
        'Không thể xóa hộ gia đình đang có nhân khẩu liên kết',
      );
    }

    if (household._count.feeRecords > 0) {
      throw new BadRequestException(
        'Không thể xóa hộ gia đình đang có khoản phí chưa đóng',
      );
    }

    return this.prisma.household.delete({
      where: { id },
    });
  }
}
