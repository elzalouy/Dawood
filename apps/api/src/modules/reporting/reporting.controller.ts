import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('reports')
export class ReportingController {
  constructor(private readonly prisma: PrismaService) {}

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
  async dashboard(@CurrentUser() user: AuthUserDto) {
    if (user.role === 'CLIENT') {
      const clientId = user.clientId ?? '';
      const [properties, designs, quotations, contracts, projects] = await Promise.all([
        this.prisma.property.count({ where: { clientId } }),
        this.prisma.designPackage.count({
          where: { clientId, status: { in: ['PENDING_CLIENT_APPROVAL', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'] } },
        }),
        this.prisma.quotation.count({ where: { clientId, status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } } }),
        this.prisma.contract.count({ where: { clientId } }),
        this.prisma.project.count({ where: { clientId } }),
      ]);
      return {
        source: 'database',
        scope: 'client',
        counts: { properties, designs, quotations, contracts, projects },
      };
    }

    const [
      users,
      leads,
      customers,
      properties,
      inspections,
      designs,
      quotations,
      contracts,
      projects,
      purchases,
      qualityChecks,
      transactions,
      dailyReports,
      changeOrders,
      handovers,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.lead.count(),
      this.prisma.customer.count(),
      this.prisma.property.count(),
      this.prisma.siteInspection.count(),
      this.prisma.designPackage.count(),
      this.prisma.quotation.count(),
      this.prisma.contract.count(),
      this.prisma.project.count(),
      this.prisma.purchaseRecord.count(),
      this.prisma.qualityCheck.count(),
      this.prisma.financialTransaction.count(),
      this.prisma.dailyReport.count(),
      this.prisma.changeOrder.count(),
      this.prisma.handover.count(),
    ]);

    return {
      source: 'database',
      scope: 'staff',
      counts: {
        users,
        leads,
        customers,
        properties,
        inspections,
        designs,
        quotations,
        contracts,
        projects,
        purchases,
        qualityChecks,
        transactions,
        dailyReports,
        changeOrders,
        handovers,
      },
    };
  }
}
