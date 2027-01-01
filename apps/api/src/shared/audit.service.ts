import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tx: Prisma.TransactionClient | PrismaService,
    entry: {
      actorId?: string | null;
      companyId?: string | null;
      action: string;
      resource: string;
      resourceId?: string | null;
      detail?: Record<string, unknown>;
    },
  ) {
    await tx.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        companyId: entry.companyId ?? null,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId ?? null,
        detail: (entry.detail ?? {}) as Prisma.InputJsonValue,
      },
    });
  }
}
