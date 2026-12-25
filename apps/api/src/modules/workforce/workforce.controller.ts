import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('workforce')
export class WorkforceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'EXECUTION_TEAM_WORKER')
  async list(@CurrentUser() user: AuthUserDto) {
    const workers = await this.prisma.worker.findMany({ orderBy: { fullName: 'asc' } });
    if (user.role === 'EXECUTION_TEAM_WORKER' || user.role === 'MANAGEMENT' || user.role === 'FINANCE_ACCOUNTANT') {
      return workers.map((worker) => {
        const base = { id: worker.id, fullName: worker.fullName, trade: worker.trade, userId: worker.userId };
        if (user.role === 'EXECUTION_TEAM_WORKER') return base;
        return {
          ...base,
          salaryAmount: worker.salaryAmount ? worker.salaryAmount.toFixed(4) : null,
          salaryCurrency: worker.salaryCurrency,
        };
      });
    }
    return [];
  }
}
