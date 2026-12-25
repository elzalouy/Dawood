import { Module } from '@nestjs/common';
import { WorkforceController } from './workforce.controller';

@Module({ controllers: [WorkforceController] })
export class WorkforceModule {}
