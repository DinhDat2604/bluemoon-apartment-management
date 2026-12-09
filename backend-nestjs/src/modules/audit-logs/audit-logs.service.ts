import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { createPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';

export interface CreateAuditLogInput {
  userId: number;
  action: string;
  entityType: string;
  entityId?: number | null;
  details: string;
}

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async logAction(
    input: CreateAuditLogInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    return client.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        details: input.details,
      },
    });
  }

  async findAll(query: QueryAuditLogsDto) {
    const where: Prisma.AuditLogWhereInput = {};

    const action = query.action?.trim();
    if (action) {
      where.action = action;
    }

    if (query.userId !== undefined) {
      where.userId = query.userId;
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      where.OR = [
        { details: { contains: keyword } },
        { action: { contains: keyword } },
        { entityType: { contains: keyword } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              role: true,
            },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return createPaginatedResponse(items, total, query);
  }
}
