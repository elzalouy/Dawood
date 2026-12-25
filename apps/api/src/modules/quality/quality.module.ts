import { Module } from '@nestjs/common';
import { OutboxModule } from '../../shared/outbox.module';
import { AuditService } from '../../shared/audit.service';
import { QualityController } from './quality.controller';
import { QualityService } from './quality.service';

@Module({
  imports: [OutboxModule],
  controllers: [QualityController],
  providers: [QualityService, AuditService],
})
export class QualityModule {}
