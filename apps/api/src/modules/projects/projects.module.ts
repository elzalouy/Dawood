import { Module } from '@nestjs/common';
import { OutboxModule } from '../../shared/outbox.module';
import { AuditService } from '../../shared/audit.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [OutboxModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, AuditService],
})
export class ProjectsModule {}
