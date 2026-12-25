import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('portal')
export class PortalController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @Roles('CLIENT')
  async summary(@CurrentUser() user: AuthUserDto) {
    if (!user.clientId) throw new DomainError('FORBIDDEN', 'Client user has no client id');
    const clientId = user.clientId;
    const [customer, properties, designs, quotations, contracts, projects] = await Promise.all([
      this.prisma.customer.findUnique({
        where: { id: clientId },
        select: { id: true, fullName: true, phone: true, email: true },
      }),
      this.prisma.property.findMany({
        where: { clientId },
        select: { id: true, name: true, address: true, city: true, unitLabel: true },
      }),
      this.prisma.designPackage.findMany({
        where: {
          clientId,
          status: { in: ['PENDING_CLIENT_APPROVAL', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'] },
        },
        select: { id: true, title: true, status: true, revision: true, summary: true },
      }),
      this.prisma.quotation.findMany({
        where: { clientId, status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } },
        select: { id: true, status: true, sellTotal: true, currency: true, version: true },
      }),
      this.prisma.contract.findMany({
        where: { clientId },
        select: { id: true, status: true, totalAmount: true, currency: true, scopeSummary: true },
      }),
      this.prisma.project.findMany({
        where: { clientId },
        select: { id: true, name: true, status: true },
      }),
    ]);

    return {
      customer,
      properties,
      designs,
      quotations: quotations.map((q) => ({
        id: q.id,
        status: q.status,
        version: q.version,
        sellTotal: { amount: q.sellTotal.toFixed(4), currency: q.currency },
      })),
      contracts: contracts.map((c) => ({
        id: c.id,
        status: c.status,
        scopeSummary: c.scopeSummary,
        totalAmount: { amount: c.totalAmount.toFixed(4), currency: c.currency },
      })),
      projects,
    };
  }
}
