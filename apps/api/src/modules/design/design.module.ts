import { Module } from '@nestjs/common';
import { OutboxModule } from '../../shared/outbox.module';
import { AuditService } from '../../shared/audit.service';
import { DesignService } from './design.service';
import { DesignController } from './design.controller';

@Module({
  imports: [OutboxModule],
  controllers: [DesignController],
  providers: [DesignService, AuditService],
})
export class DesignModule {}
