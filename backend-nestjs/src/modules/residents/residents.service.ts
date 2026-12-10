import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Prisma, ResidenceType } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateResidentDto } from './dto/create-resident.dto';
import { ExportTempResidenceDto } from './dto/export-temp-residence.dto';
import { QueryResidentDto } from './dto/query-resident.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';

const HOUSEHOLD_INCLUDE = {
  select: {
    id: true,
    householdCode: true,
    headName: true,
    phone: true,
    type: true,
    apartment: {
      select: {
        id: true,
        apartmentCode: true,
        floor: true,
        area: true,
        status: true,
      },
    },
  },
} as const;

@Injectable()
export class ResidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private formatResident<
    T extends {
      household: {
        id: number;
        householdCode: string;
        headName: string;
        phone: string;
        type: string;
        apartment: {
          id: number;
          apartmentCode: string;
          floor: number;
          area: Prisma.Decimal;
          status: string;
        };
      };
    },
  >(resident: T) {
    return {
      ...resident,
      household: {
        ...resident.household,
        apartment: {
          ...resident.household.apartment,
          area: Number(resident.household.apartment.area),
        },
      },
    };
  }

  private formatDateUTC_DDMMYYYY(date: Date | null | undefined): string {
    if (!date) return '';
    const d = new Date(date);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }

  async findAll(query: QueryResidentDto) {
    const where: Prisma.ResidentWhereInput = {};

    if (query.householdId !== undefined) {
      where.householdId = query.householdId;
    }

    if (query.floor !== undefined) {
      where.household = {
        apartment: { floor: query.floor },
      };
    }

    if (query.residenceType !== undefined) {
      where.residenceType = query.residenceType;
    }

    if (query.isHead !== undefined) {
      where.isHead = query.isHead;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { fullName: { contains: keyword } },
        { cccd: { contains: keyword } },
        { phone: { contains: keyword } },
        { backupPhone: { contains: keyword } },
        { household: { householdCode: { contains: keyword } } },
        { household: { apartment: { apartmentCode: { contains: keyword } } } },
      ];
    }

    const [rawItems, total] = await this.prisma.$transaction([
      this.prisma.resident.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [
          { isActive: 'desc' },
          { isHead: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          household: HOUSEHOLD_INCLUDE,
        },
      }),
      this.prisma.resident.count({ where }),
    ]);

    const items = rawItems.map((r) => this.formatResident(r));
    return createPaginatedResponse(items, total, query);
  }

  async findOne(id: number) {
    const resident = await this.prisma.resident.findUnique({
      where: { id },
      include: {
        household: HOUSEHOLD_INCLUDE,
      },
    });

    if (!resident) {
      throw new NotFoundException(`Không tìm thấy cư dân với ID ${id}`);
    }

    return this.formatResident(resident);
  }

  async getTempResidencePreview(filters: ExportTempResidenceDto) {
    if (filters.householdId !== undefined) {
      const hh = await this.prisma.household.findUnique({
        where: { id: filters.householdId },
        select: { id: true },
      });
      if (!hh) {
        throw new NotFoundException(
          `Không tìm thấy hộ gia đình với ID ${filters.householdId}`,
        );
      }
    }

    const residents = await this.prisma.resident.findMany({
      where: {
        isActive: true,
        residenceType: ResidenceType.TAM_TRU,
        ...(filters.householdId !== undefined && {
          householdId: filters.householdId,
        }),
        ...(filters.floor !== undefined && {
          household: { apartment: { floor: filters.floor } },
        }),
      },
      orderBy: [
        { household: { apartment: { floor: 'asc' } } },
        { household: { apartment: { apartmentCode: 'asc' } } },
        { isHead: 'desc' },
        { id: 'asc' },
      ],
      include: {
        household: {
          select: {
            id: true,
            householdCode: true,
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
    });

    const warnings: Array<{
      residentId: number;
      fullName: string;
      apartmentCode: string;
      householdCode: string;
      missingFields: string[];
    }> = [];

    const items = residents.map((resident) => {
      const missingFields: string[] = [];
      if (!resident.cccd || !resident.cccd.trim()) {
        missingFields.push('Số CCCD');
      }
      if (!resident.permanentAddress || !resident.permanentAddress.trim()) {
        missingFields.push('Địa chỉ thường trú');
      }
      if (!resident.startDate) {
        missingFields.push('Ngày bắt đầu cư trú');
      }

      if (missingFields.length > 0) {
        warnings.push({
          residentId: resident.id,
          fullName: resident.fullName,
          apartmentCode: resident.household.apartment.apartmentCode,
          householdCode: resident.household.householdCode,
          missingFields,
        });
      }

      return {
        id: resident.id,
        fullName: resident.fullName,
        dob: resident.dob,
        gender: resident.gender,
        cccd: resident.cccd,
        phone: resident.phone,
        backupPhone: resident.backupPhone,
        permanentAddress: resident.permanentAddress,
        relationship: resident.relationship,
        residenceType: resident.residenceType,
        isHead: resident.isHead,
        startDate: resident.startDate,
        householdId: resident.householdId,
        householdCode: resident.household.householdCode,
        apartmentId: resident.household.apartment.id,
        apartmentCode: resident.household.apartment.apartmentCode,
        floor: resident.household.apartment.floor,
        isValid: missingFields.length === 0,
        missingFields,
      };
    });

    return {
      totalChecked: items.length,
      validCount: items.length - warnings.length,
      warningCount: warnings.length,
      warnings,
      items,
    };
  }

  async buildTempResidenceExcel(
    filters: ExportTempResidenceDto,
  ): Promise<Buffer> {
    const preview = await this.getTempResidencePreview(filters);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Khai bao tam tru');

    worksheet.mergeCells('A1:J1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value =
      'DANH SÁCH CƯ DÂN KHAI BÁO TẠM TRÚ - CHUNG CƯ BLUEMOON';
    titleCell.font = { size: 14, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 28;

    const now = new Date();
    const exportedAt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    worksheet.mergeCells('A2:J2');
    const subCell = worksheet.getCell('A2');
    subCell.value = `Tổng số cư dân tạm trú: ${preview.totalChecked} | Hợp lệ: ${preview.validCount} | Ngày xuất: ${exportedAt}`;
    subCell.font = { size: 10, italic: true, color: { argb: 'FF475569' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    const headerRow = worksheet.getRow(4);
    headerRow.values = [
      'STT',
      'Họ và tên',
      'Ngày sinh',
      'Giới tính',
      'Số CCCD/CMND',
      'Số điện thoại',
      'Địa chỉ thường trú',
      'Chỗ ở hiện nay (Chung cư BlueMoon)',
      'Quan hệ với chủ hộ',
      'Ngày bắt đầu cư trú',
    ];
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
      };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    preview.items.forEach((item, index) => {
      const row = worksheet.getRow(5 + index);
      row.values = [
        index + 1,
        item.fullName,
        this.formatDateUTC_DDMMYYYY(item.dob),
        item.gender ?? '',
        item.cccd || '',
        item.phone || '',
        item.permanentAddress || '',
        `Căn hộ ${item.apartmentCode} - Tầng ${item.floor} (${item.householdCode})`,
        item.relationship,
        this.formatDateUTC_DDMMYYYY(item.startDate),
      ];
      row.height = 22;
      row.eachCell((cell, colNumber) => {
        cell.alignment = {
          horizontal:
            colNumber === 1 ||
            colNumber === 3 ||
            colNumber === 4 ||
            colNumber === 5 ||
            colNumber === 6 ||
            colNumber === 10
              ? 'center'
              : 'left',
          vertical: 'middle',
          wrapText: true,
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    });

    worksheet.columns = [
      { width: 7 },
      { width: 24 },
      { width: 14 },
      { width: 11 },
      { width: 18 },
      { width: 16 },
      { width: 34 },
      { width: 36 },
      { width: 18 },
      { width: 18 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async create(dto: CreateResidentDto, userId: number) {
    const household = await this.prisma.household.findUnique({
      where: { id: dto.householdId },
      include: {
        apartment: { select: { apartmentCode: true } },
      },
    });

    if (!household) {
      throw new NotFoundException(
        `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
      );
    }

    const existingCccd = await this.prisma.resident.findUnique({
      where: { cccd: dto.cccd },
      select: { id: true },
    });

    if (existingCccd) {
      throw new ConflictException(
        `Số CCCD "${dto.cccd}" đã tồn tại trong hệ thống`,
      );
    }

    const isActive = dto.isActive ?? true;
    const effectiveIsHead = isActive ? (dto.isHead ?? false) : false;

    return this.prisma.$transaction(async (tx) => {
      if (effectiveIsHead && isActive) {
        await tx.resident.updateMany({
          where: { householdId: dto.householdId, isHead: true },
          data: { isHead: false },
        });
      }

      const created = await tx.resident.create({
        data: {
          householdId: dto.householdId,
          fullName: dto.fullName,
          dob: dto.dob ? new Date(dto.dob) : null,
          gender: dto.gender ?? null,
          cccd: dto.cccd,
          phone: dto.phone ?? null,
          backupPhone: dto.backupPhone ?? null,
          permanentAddress: dto.permanentAddress,
          relationship:
            dto.relationship ?? (effectiveIsHead ? 'Chủ hộ' : 'Thành viên'),
          residenceType: dto.residenceType ?? ResidenceType.THUONG_TRU,
          startDate: new Date(dto.startDate),
          isHead: effectiveIsHead,
          isActive,
        },
        include: {
          household: HOUSEHOLD_INCLUDE,
        },
      });

      if (effectiveIsHead && isActive) {
        await tx.household.update({
          where: { id: dto.householdId },
          data: {
            headName: created.fullName,
            ...(created.phone && { phone: created.phone }),
          },
        });
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_RESIDENT',
          entityType: 'Resident',
          entityId: created.id,
          details: `Thêm cư dân "${created.fullName}" (CCCD: ${created.cccd}) vào hộ ${household.householdCode} - căn hộ ${household.apartment.apartmentCode}${created.isHead ? ' [Chủ hộ]' : ''}`,
        },
        tx,
      );

      return this.formatResident(created);
    });
  }

  async update(id: number, dto: UpdateResidentDto, userId: number) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      select: {
        id: true,
        householdId: true,
        fullName: true,
        cccd: true,
        isHead: true,
        isActive: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy cư dân với ID ${id}`);
    }

    const targetHouseholdId = dto.householdId ?? existing.householdId;
    if (
      dto.householdId !== undefined &&
      dto.householdId !== existing.householdId
    ) {
      const nextHousehold = await this.prisma.household.findUnique({
        where: { id: dto.householdId },
        select: { id: true },
      });

      if (!nextHousehold) {
        throw new NotFoundException(
          `Không tìm thấy hộ gia đình với ID ${dto.householdId}`,
        );
      }
    }

    if (dto.cccd !== undefined && dto.cccd !== existing.cccd) {
      const duplicateCccd = await this.prisma.resident.findFirst({
        where: {
          cccd: dto.cccd,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicateCccd) {
        throw new ConflictException(
          `Số CCCD "${dto.cccd}" đã tồn tại trong hệ thống`,
        );
      }
    }

    const nextIsActive = dto.isActive ?? existing.isActive;
    const requestedHead = dto.isHead ?? existing.isHead;
    const effectiveIsHead = nextIsActive ? requestedHead : false;

    const { dob, startDate, backupPhone, phone, gender, ...rest } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (effectiveIsHead && nextIsActive) {
        await tx.resident.updateMany({
          where: {
            householdId: targetHouseholdId,
            id: { not: id },
            isHead: true,
          },
          data: { isHead: false },
        });
      }

      const updated = await tx.resident.update({
        where: { id },
        data: {
          ...rest,
          isHead: effectiveIsHead,
          isActive: nextIsActive,
          ...(dob !== undefined && { dob: dob ? new Date(dob) : null }),
          ...(gender !== undefined && { gender: gender ?? null }),
          ...(phone !== undefined && { phone: phone ?? null }),
          ...(backupPhone !== undefined && {
            backupPhone: backupPhone ?? null,
          }),
          ...(startDate !== undefined && { startDate: new Date(startDate) }),
        },
        include: {
          household: HOUSEHOLD_INCLUDE,
        },
      });

      if (effectiveIsHead && nextIsActive) {
        await tx.household.update({
          where: { id: targetHouseholdId },
          data: {
            headName: updated.fullName,
            ...(updated.phone && { phone: updated.phone }),
          },
        });
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_RESIDENT',
          entityType: 'Resident',
          entityId: id,
          details: `Cập nhật hồ sơ cư dân "${updated.fullName}" (Căn hộ ${updated.household.apartment.apartmentCode}, ${updated.isActive ? 'Đang cư trú' : 'Đã chuyển đi'})`,
        },
        tx,
      );

      return this.formatResident(updated);
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.resident.findUnique({
      where: { id },
      include: {
        household: {
          select: {
            householdCode: true,
            apartment: { select: { apartmentCode: true } },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy cư dân với ID ${id}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.resident.delete({
        where: { id },
      });

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_RESIDENT',
          entityType: 'Resident',
          entityId: id,
          details: `Xóa hồ sơ cư dân "${existing.fullName}" (Hộ ${existing.household.householdCode} - Căn hộ ${existing.household.apartment.apartmentCode})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
