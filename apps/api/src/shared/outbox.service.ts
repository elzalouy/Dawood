import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

@Injectable()
export class OutboxService {
  async enqueue(
    tx: Prisma.TransactionClient,
    event: {
      eventType: string;
      aggregateType: string;
      aggregateId: string;
      companyId?: string | null;
      payload: Record<string, unknown>;
    },
  ) {
    await tx.outboxEvent.create({
      data: {
        id: randomUUID(),
        companyId: event.companyId ?? null,
        eventType: event.eventType,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        payload: event.payload as Prisma.InputJsonValue,
      },
    });
  }
}
