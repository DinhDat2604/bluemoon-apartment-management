import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Prisma, RoomStatus } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { QueryTenantDto } from './dto/query-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

const ROOM_SELECT = {
  id: true,
  roomCode: true,
  address: true,
  floor: true,
  status: true,
} as const;

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  private async syncRoomStatus(tx: Prisma.TransactionClient, roomId: number) {
    const activeCount = await tx.tenant.count({
      where: { roomId, isActive: true },
    });

    await tx.room.update({
      where: { id: roomId },
      data: {
        status:
          activeCount > 0 ? RoomStatus.DA_CHO_THUE : RoomStatus.CON_TRONG,
      },
    });
  }

  async findAll(query: QueryTenantDto) {
    const where: Prisma.TenantWhereInput = {};

    if (query.roomId !== undefined) {
      where.roomId = query.roomId;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.isPrimary !== undefined) {
      where.isPrimary = query.isPrimary;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { fullName: { contains: keyword } },
        { cccd: { contains: keyword } },
        { phone: { contains: keyword } },
        { backupPhone: { contains: keyword } },
        { room: { roomCode: { contains: keyword } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.tenant.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [
          { isActive: 'desc' },
          { isPrimary: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          room: {
            select: ROOM_SELECT,
          },
        },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }

  async findOne(id: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        room: {
          select: ROOM_SELECT,
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Không tìm thấy khách thuê với ID ${id}`);
    }

    return tenant;
  }

  private formatDateUTC_DDMMYYYY(date: Date | null | undefined): string {
    if (!date) return '';
    const d = new Date(date);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }

  async getTempResidencePreview(roomId?: number) {
    if (roomId !== undefined) {
      const room = await this.prisma.room.findUnique({
        where: { id: roomId },
        select: { id: true },
      });
      if (!room) {
        throw new NotFoundException(`Không tìm thấy phòng với ID ${roomId}`);
      }
    }

    const tenants = await this.prisma.tenant.findMany({
      where: {
        isActive: true,
        ...(roomId !== undefined && { roomId }),
      },
      orderBy: [
        { room: { address: 'asc' } },
        { room: { floor: 'asc' } },
        { room: { roomCode: 'asc' } },
        { isPrimary: 'desc' },
        { id: 'asc' },
      ],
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

    const warnings: Array<{
      tenantId: number;
      fullName: string;
      roomCode: string;
      address: string;
      missingFields: string[];
    }> = [];

    const items = tenants.map((tenant) => {
      const missingFields: string[] = [];
      if (!tenant.cccd || !tenant.cccd.trim()) {
        missingFields.push('Số CCCD');
      }
      if (!tenant.permanentAddress || !tenant.permanentAddress.trim()) {
        missingFields.push('Địa chỉ thường trú');
      }
      if (!tenant.startDate) {
        missingFields.push('Ngày bắt đầu ở');
      }

      if (missingFields.length > 0) {
        warnings.push({
          tenantId: tenant.id,
          fullName: tenant.fullName,
          roomCode: tenant.room.roomCode,
          address: tenant.room.address,
          missingFields,
        });
      }

      return {
        id: tenant.id,
        fullName: tenant.fullName,
        cccd: tenant.cccd,
        phone: tenant.phone,
        backupPhone: tenant.backupPhone,
        permanentAddress: tenant.permanentAddress,
        isPrimary: tenant.isPrimary,
        startDate: tenant.startDate,
        roomId: tenant.roomId,
        roomCode: tenant.room.roomCode,
        address: tenant.room.address,
        floor: tenant.room.floor,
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

  async buildTempResidenceExcel(roomId?: number): Promise<Buffer> {
    const preview = await this.getTempResidencePreview(roomId);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Khai bao tam tru');

    worksheet.mergeCells('A1:H1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'DANH SÁCH NHÂN KHẨU KHAI BÁO TẠM TRÚ';
    titleCell.font = { size: 14, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 28;

    const now = new Date();
    const exportedAt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    worksheet.mergeCells('A2:H2');
    const subCell = worksheet.getCell('A2');
    subCell.value = `Tổng số nhân khẩu: ${preview.totalChecked} | Hợp lệ: ${preview.validCount} | Ngày xuất: ${exportedAt}`;
    subCell.font = { size: 10, italic: true, color: { argb: 'FF475569' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(2).height = 20;

    const headerRow = worksheet.getRow(4);
    headerRow.values = [
      'STT',
      'Họ và tên',
      'Số CCCD/CMND',
      'Số điện thoại',
      'Địa chỉ thường trú',
      'Chỗ ở hiện nay (Địa chỉ - Phòng)',
      'Vai trò (Người thuê chính / Ở cùng)',
      'Ngày bắt đầu ở',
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
        item.cccd || '',
        item.phone || '',
        item.permanentAddress || '',
        `${item.address} - Phòng ${item.roomCode}`,
        item.isPrimary ? 'Người thuê chính' : 'Ở cùng',
        this.formatDateUTC_DDMMYYYY(item.startDate),
      ];
      row.height = 22;
      row.eachCell((cell, colNumber) => {
        cell.alignment = {
          horizontal:
            colNumber === 1 || colNumber === 3 || colNumber === 4 || colNumber === 8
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
      { width: 18 },
      { width: 16 },
      { width: 34 },
      { width: 36 },
      { width: 24 },
      { width: 16 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async create(dto: CreateTenantDto, userId: number) {
    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: { id: true, roomCode: true },
    });

    if (!room) {
      throw new NotFoundException(`Không tìm thấy phòng với ID ${dto.roomId}`);
    }

    const existingCccd = await this.prisma.tenant.findUnique({
      where: { cccd: dto.cccd },
      select: { id: true },
    });

    if (existingCccd) {
      throw new ConflictException(
        `Số CCCD "${dto.cccd}" đã tồn tại trong hệ thống`,
      );
    }

    const isActive = dto.isActive ?? true;
    const effectiveIsPrimary = isActive ? (dto.isPrimary ?? false) : false;

    return this.prisma.$transaction(async (tx) => {
      if (effectiveIsPrimary && isActive) {
        await tx.tenant.updateMany({
          where: { roomId: dto.roomId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      const created = await tx.tenant.create({
        data: {
          roomId: dto.roomId,
          fullName: dto.fullName,
          cccd: dto.cccd,
          phone: dto.phone,
          backupPhone: dto.backupPhone ?? null,
          permanentAddress: dto.permanentAddress,
          startDate: new Date(dto.startDate),
          isPrimary: effectiveIsPrimary,
          isActive,
        },
        include: {
          room: {
            select: ROOM_SELECT,
          },
        },
      });

      await this.syncRoomStatus(tx, dto.roomId);

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'CREATE_TENANT',
          entityType: 'Tenant',
          entityId: created.id,
          details: `Thêm khách thuê "${created.fullName}" (CCCD: ${created.cccd}) vào phòng ${room.roomCode}${created.isPrimary ? ' [Người thuê chính]' : ''}`,
        },
        tx,
      );

      return created;
    });
  }

  async update(id: number, dto: UpdateTenantDto, userId: number) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
      select: {
        id: true,
        roomId: true,
        fullName: true,
        cccd: true,
        isPrimary: true,
        isActive: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy khách thuê với ID ${id}`);
    }

    const targetRoomId = dto.roomId ?? existing.roomId;
    if (dto.roomId !== undefined && dto.roomId !== existing.roomId) {
      const nextRoom = await this.prisma.room.findUnique({
        where: { id: dto.roomId },
        select: { id: true },
      });

      if (!nextRoom) {
        throw new NotFoundException(`Không tìm thấy phòng với ID ${dto.roomId}`);
      }
    }

    if (dto.cccd !== undefined && dto.cccd !== existing.cccd) {
      const duplicateCccd = await this.prisma.tenant.findFirst({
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
    const requestedPrimary = dto.isPrimary ?? existing.isPrimary;
    const effectiveIsPrimary = nextIsActive ? requestedPrimary : false;

    const { startDate, backupPhone, ...rest } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (effectiveIsPrimary && nextIsActive) {
        await tx.tenant.updateMany({
          where: {
            roomId: targetRoomId,
            id: { not: id },
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      const updated = await tx.tenant.update({
        where: { id },
        data: {
          ...rest,
          isPrimary: effectiveIsPrimary,
          isActive: nextIsActive,
          ...(backupPhone !== undefined && { backupPhone: backupPhone ?? null }),
          ...(startDate !== undefined && { startDate: new Date(startDate) }),
        },
        include: {
          room: {
            select: ROOM_SELECT,
          },
        },
      });

      await this.syncRoomStatus(tx, targetRoomId);
      if (targetRoomId !== existing.roomId) {
        await this.syncRoomStatus(tx, existing.roomId);
      }

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'UPDATE_TENANT',
          entityType: 'Tenant',
          entityId: id,
          details: `Cập nhật hồ sơ khách thuê "${updated.fullName}" (Phòng ${updated.room.roomCode}, ${updated.isActive ? 'Đang ở' : 'Đã trả phòng'})`,
        },
        tx,
      );

      return updated;
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        room: {
          select: { roomCode: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Không tìm thấy khách thuê với ID ${id}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.tenant.delete({
        where: { id },
      });

      await this.syncRoomStatus(tx, existing.roomId);

      await this.auditLogsService.logAction(
        {
          userId,
          action: 'DELETE_TENANT',
          entityType: 'Tenant',
          entityId: id,
          details: `Xóa hồ sơ khách thuê "${existing.fullName}" (Phòng ${existing.room.roomCode})`,
        },
        tx,
      );

      return deleted;
    });
  }
}
