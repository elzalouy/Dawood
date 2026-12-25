import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.tick();
    }, 3000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    const rows = await this.prisma.outboxEvent.findMany({
      where: { publishedAt: null, attempts: { lt: 8 } },
      take: 20,
      orderBy: { occurredAt: 'asc' },
    });
    for (const row of rows) {
      try {
        this.logger.log(`Handled ${row.eventType} ${row.aggregateId}`);
        await this.prisma.outboxEvent.update({
          where: { id: row.id },
          data: { publishedAt: new Date(), attempts: { increment: 1 } },
        });
      } catch (error) {
        await this.prisma.outboxEvent.update({
          where: { id: row.id },
          data: {
            attempts: { increment: 1 },
            lastError: error instanceof Error ? error.message.slice(0, 240) : 'unknown',
          },
        });
      }
    }
  }
}
