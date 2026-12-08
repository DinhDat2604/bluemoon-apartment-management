import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VehicleType } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { QueryVehicleDto } from './dto/query-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

export const VEHICLE_MONTHLY_FEE: Record<VehicleType, number> = {
  [VehicleType.XE_MAY]: 70000,
  [VehicleType.O_TO]: 1200000,
};

const HOUSEHOLD_SELECT = {
  id: true,
  apartmentCode: true,
  floor: true,
  ownerName: true,
} as const;

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  private attachMonthlyFee<T extends { vehicleType: VehicleType }>(
    vehicle: T,
  ): T & { monthlyFee: number } {
    return {
      ...vehicle,
      monthlyFee: VEHICLE_MONTHLY_FEE[vehicle.vehicleType] ?? 0,
    };
  }

  async findAll(query: QueryVehicleDto) {
    const where: Prisma.VehicleWhereInput = {};

    if (query.vehicleType !== undefined) {
      where.vehicleType = query.vehicleType;
    }

    if (query.householdId !== undefined) {
      where.householdId = query.householdId;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { licensePlate: { contains: keyword } },
        { household: { apartmentCode: { contains: keyword } } },
        { household: { ownerName: { contains: keyword } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.vehicle.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ registeredAt: 'desc' }, { id: 'desc' }],
        include: {
          household: {
            select: HOUSEHOLD_SELECT,
          },
        },
      }),
      this.prisma.vehicle.count({ where }),
    ]);

    const itemsWithFee = items.map((item) => this.attachMonthlyFee(item));
    return createPaginatedResponse(itemsWithFee, total, query);
  }

  async findActiveByHousehold(householdId: number) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: HOUSEHOLD_SELECT,
    });

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${householdId}`,
      );
    }

    const vehicles = await this.prisma.vehicle.findMany({
      where: {
        householdId,
        isActive: true,
      },
      orderBy: [{ vehicleType: 'asc' }, { id: 'asc' }],
    });

    const vehiclesWithFee = vehicles.map((v) => this.attachMonthlyFee(v));
    const totalMonthlyFee = vehiclesWithFee.reduce(
      (sum, v) => sum + v.monthlyFee,
      0,
    );

    return {
      household,
      vehicles: vehiclesWithFee,
      totalMonthlyFee,
    };
  }

  async create(dto: CreateVehicleDto) {
    const household = await this.prisma.household.findUnique({
      where: { id: dto.householdId },
      select: { id: true },
    });

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
      );
    }

    const existingPlate = await this.prisma.vehicle.findUnique({
      where: { licensePlate: dto.licensePlate },
      select: { id: true },
    });

    if (existingPlate) {
      throw new ConflictException(
        `Biển số xe "${dto.licensePlate}" đã tồn tại trong hệ thống`,
      );
    }

    const created = await this.prisma.vehicle.create({
      data: {
        householdId: dto.householdId,
        vehicleType: dto.vehicleType,
        licensePlate: dto.licensePlate,
        brand: dto.brand?.trim() || null,
      },
      include: {
        household: {
          select: HOUSEHOLD_SELECT,
        },
      },
    });

    return this.attachMonthlyFee(created);
  }

  async update(id: number, dto: UpdateVehicleDto) {
    const existing = await this.prisma.vehicle.findUnique({
      where: { id },
      select: { id: true, householdId: true, licensePlate: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phương tiện với ID ${id}`);
    }

    if (
      dto.householdId !== undefined &&
      dto.householdId !== existing.householdId
    ) {
      const household = await this.prisma.household.findUnique({
        where: { id: dto.householdId },
        select: { id: true },
      });

      if (!household) {
        throw new NotFoundException(
          `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
        );
      }
    }

    if (
      dto.licensePlate !== undefined &&
      dto.licensePlate !== existing.licensePlate
    ) {
      const duplicatePlate = await this.prisma.vehicle.findUnique({
        where: { licensePlate: dto.licensePlate },
        select: { id: true },
      });

      if (duplicatePlate) {
        throw new ConflictException(
          `Biển số xe "${dto.licensePlate}" đã tồn tại trong hệ thống`,
        );
      }
    }

    const updated = await this.prisma.vehicle.update({
      where: { id },
      data: {
        ...(dto.householdId !== undefined && { householdId: dto.householdId }),
        ...(dto.vehicleType !== undefined && { vehicleType: dto.vehicleType }),
        ...(dto.licensePlate !== undefined && {
          licensePlate: dto.licensePlate,
        }),
        ...(dto.brand !== undefined && { brand: dto.brand.trim() || null }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      include: {
        household: {
          select: HOUSEHOLD_SELECT,
        },
      },
    });

    return this.attachMonthlyFee(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.vehicle.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phương tiện với ID ${id}`);
    }

    return this.prisma.vehicle.delete({
      where: { id },
    });
  }
}
