import { Module } from '@nestjs/common';
import { OutboxModule } from '../../shared/outbox.module';
import { AuditService } from '../../shared/audit.service';
import { ContractsService } from './contracts.service';
import { ContractsController } from './contracts.controller';

@Module({
  imports: [OutboxModule],
  controllers: [ContractsController],
  providers: [ContractsService, AuditService],
})
export class ContractsModule {}
