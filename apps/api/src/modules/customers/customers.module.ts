import { Module } from '@nestjs/common';
import { AuditService } from '../../shared/audit.service';
import { OutboxModule } from '../../shared/outbox.module';
import { CustomersService } from './application/customers.service';
import { LeadsController } from './presentation/leads.controller';
import { CustomersController } from './presentation/customers.controller';

@Module({
  imports: [OutboxModule],
  controllers: [LeadsController, CustomersController],
  providers: [CustomersService, AuditService],
})
export class CustomersModule {}
