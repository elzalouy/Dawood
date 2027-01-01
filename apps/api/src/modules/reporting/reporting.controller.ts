import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ReportingService } from './reporting.service';

@Controller('reports')
export class ReportingController {
  constructor(private readonly reporting: ReportingService) {}

  @Get('dashboard')
  @Roles(
    'SUPER_ADMIN',
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'EXECUTION_TEAM_WORKER',
    'FINANCE_ACCOUNTANT',
    'CLIENT',
  )
  dashboard(@CurrentUser() user: AuthUserDto) {
    return this.reporting.dashboard(user);
  }
}
