import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryMyInvoicesDto } from './dto/query-my-invoices.dto';

@Injectable()
export class ResidentPortalService {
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

  async getMyApartment(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        phone: true,
        role: true,
        residentId: true,
        resident: {
          select: {
            id: true,
            householdId: true,
            fullName: true,
            dob: true,
            gender: true,
            cccd: true,
            phone: true,
            backupPhone: true,
            permanentAddress: true,
            relationship: true,
            residenceType: true,
            startDate: true,
            isHead: true,
            isActive: true,
            household: {
              select: {
                id: true,
                householdCode: true,
                apartmentId: true,
                headName: true,
                phone: true,
                type: true,
                moveInDate: true,
                isActive: true,
                apartment: {
                  select: {
                    id: true,
                    apartmentCode: true,
                    floor: true,
                    area: true,
                    status: true,
                  },
                },
                residents: {
                  where: { isActive: true },
                  orderBy: [{ isHead: 'desc' }, { createdAt: 'asc' }],
                  select: {
                    id: true,
                    fullName: true,
                    phone: true,
                    relationship: true,
                    residenceType: true,
                    isHead: true,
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

    if (!user.residentId || !user.resident) {
      return {
        linked: false,
        message: 'Tài khoản chưa được Ban quản trị liên kết với căn hộ nào',
        resident: null,
        household: null,
        apartment: null,
        members: [],
      };
    }

    const { household, ...residentInfo } = user.resident;
    const { apartment, residents: members, ...householdInfo } = household;

    return {
      linked: true,
      message: null,
      resident: residentInfo,
      household: householdInfo,
      apartment: {
        ...apartment,
        area: Number(apartment.area),
      },
      members,
    };
  }

  async getMyInvoices(userId: number, query: QueryMyInvoicesDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        residentId: true,
        resident: {
          select: {
            id: true,
            householdId: true,
            household: {
              select: {
                apartmentId: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy thông tin người dùng');
    }

    if (!user.residentId || !user.resident) {
      return {
        linked: false,
        message: 'Tài khoản chưa được Ban quản trị liên kết với căn hộ nào',
        items: [],
      };
    }

    const where: Prisma.InvoiceWhereInput = {
      apartmentId: user.resident.household.apartmentId,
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
        apartment: {
          select: {
            id: true,
            apartmentCode: true,
            floor: true,
            area: true,
          },
        },
        household: {
          select: {
            id: true,
            householdCode: true,
            headName: true,
            phone: true,
            type: true,
          },
        },
      },
    });

    const items = rawInvoices.map((inv) => ({
      ...inv,
      apartment: {
        ...inv.apartment,
        area: Number(inv.apartment.area),
      },
      managementFee: Number(inv.managementFee),
      areaSnapshot: Number(inv.areaSnapshot),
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

  async getContributions(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        residentId: true,
        resident: {
          select: {
            id: true,
            householdId: true,
            household: {
              select: {
                id: true,
                householdCode: true,
                headName: true,
                apartment: {
                  select: {
                    id: true,
                    apartmentCode: true,
                    floor: true,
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

    const [rawCampaigns, totalActiveHouseholds] = await this.prisma.$transaction([
      this.prisma.contributionCampaign.findMany({
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }, { id: 'desc' }],
        include: {
          records: {
            select: {
              amount: true,
              householdId: true,
            },
          },
        },
      }),
      this.prisma.household.count({ where: { isActive: true } }),
    ]);

    const householdId = user.resident?.householdId ?? null;

    const campaigns = rawCampaigns.map((camp) => {
      const totalAmount = camp.records.reduce(
        (sum, r) => sum + Number(r.amount),
        0,
      );
      const participatingHouseholdsCount = new Set(
        camp.records
          .filter((r) => r.householdId !== null)
          .map((r) => r.householdId as number),
      ).size;
      const myRecords =
        householdId !== null
          ? camp.records.filter((r) => r.householdId === householdId)
          : [];
      const myHouseholdTotal = myRecords.reduce(
        (sum, r) => sum + Number(r.amount),
        0,
      );

      return {
        id: camp.id,
        code: camp.code,
        title: camp.title,
        organizer: camp.organizer,
        description: camp.description,
        suggestedAmount:
          camp.suggestedAmount !== null ? Number(camp.suggestedAmount) : null,
        startDate: camp.startDate,
        endDate: camp.endDate,
        status: camp.status,
        totalAmount,
        totalRecords: camp.records.length,
        participatingHouseholdsCount,
        totalActiveHouseholds,
        myHouseholdTotal,
        myHouseholdRecordsCount: myRecords.length,
      };
    });

    if (!user.residentId || !user.resident || householdId === null) {
      return {
        linked: false,
        message: 'Tài khoản chưa được Ban quản trị liên kết với căn hộ nào',
        household: null,
        campaigns,
        myContributions: [],
      };
    }

    const myContributionsRaw = await this.prisma.contributionRecord.findMany({
      where: { householdId },
      orderBy: [{ contributedAt: 'desc' }, { id: 'desc' }],
      include: {
        campaign: {
          select: {
            id: true,
            code: true,
            title: true,
            organizer: true,
            status: true,
            startDate: true,
            endDate: true,
          },
        },
        resident: {
          select: {
            id: true,
            fullName: true,
            relationship: true,
          },
        },
      },
    });

    const myContributions = myContributionsRaw.map((rec) => ({
      id: rec.id,
      campaignId: rec.campaignId,
      householdId: rec.householdId,
      residentId: rec.residentId,
      apartmentCode: rec.apartmentCode,
      householdCode: rec.householdCode,
      contributorName: rec.contributorName,
      relationship: rec.relationship,
      amount: Number(rec.amount),
      paymentMethod: rec.paymentMethod,
      contributedAt: rec.contributedAt,
      note: rec.note,
      campaign: rec.campaign,
      resident: rec.resident,
    }));

    return {
      linked: true,
      message: null,
      household: user.resident.household,
      campaigns,
      myContributions,
    };
  }
}
