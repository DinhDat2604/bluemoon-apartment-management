import { Injectable } from '@nestjs/common';
import { ApartmentStatus } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalApartments,
      emptyApartments,
      ownerOccupiedApartments,
      rentedApartments,
      totalHouseholds,
      totalResidents,
      rawEmptyApartmentList,
    ] = await this.prisma.$transaction([
      this.prisma.apartment.count(),
      this.prisma.apartment.count({
        where: { status: ApartmentStatus.TRONG },
      }),
      this.prisma.apartment.count({
        where: { status: ApartmentStatus.CHINH_CHU },
      }),
      this.prisma.apartment.count({
        where: { status: ApartmentStatus.CHO_THUE },
      }),
      this.prisma.household.count({ where: { isActive: true } }),
      this.prisma.resident.count({ where: { isActive: true } }),
      this.prisma.apartment.findMany({
        where: { status: ApartmentStatus.TRONG },
        orderBy: [{ floor: 'asc' }, { apartmentCode: 'asc' }],
        take: 10,
      }),
    ]);

    return {
      totalApartments,
      emptyApartments,
      ownerOccupiedApartments,
      rentedApartments,
      totalHouseholds,
      totalResidents,
      totalActiveHouseholds: totalHouseholds,
      totalActiveResidents: totalResidents,
      emptyApartmentList: rawEmptyApartmentList.map((apt) => ({
        ...apt,
        area: Number(apt.area),
      })),
    };
  }
}
