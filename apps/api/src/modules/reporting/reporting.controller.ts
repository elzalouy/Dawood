import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { ReportingService } from './reporting.service';

@Controller('reports')
export class ReportingController {
  constructor(private readonly reporting: ReportingService) {}

  @Get('dashboard')
  @RequirePermissions('dashboard.read')
  dashboard(@CurrentUser() user: AuthUserDto) {
    return this.reporting.dashboard(user);
  }
}
