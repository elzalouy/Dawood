import { Module } from '@nestjs/common';
import { OutboxModule } from '../../shared/outbox.module';
import { SiteInspectionsService } from './site-inspections.service';
import { SiteInspectionsController } from './site-inspections.controller';

@Module({
  imports: [OutboxModule],
  controllers: [SiteInspectionsController],
  providers: [SiteInspectionsService],
})
export class SiteInspectionsModule {}
