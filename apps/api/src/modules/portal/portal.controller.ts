import { Controller, Get, Param } from '@nestjs/common';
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
    const clientId = this.requireClient(user);
    const [customer, properties, designs, quotations, contracts, projects, changeOrders, transactions, handovers, dailyReports] =
      await Promise.all([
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
          select: { id: true, status: true, totalAmount: true, currency: true, scopeSummary: true, paymentSchedule: true },
        }),
        this.prisma.project.findMany({
          where: { clientId },
          select: { id: true, name: true, status: true },
        }),
        this.prisma.changeOrder.findMany({
          where: { clientId, clientFacing: true },
          select: { id: true, title: true, status: true, amountDelta: true, currency: true },
        }),
        this.prisma.financialTransaction.findMany({
          where: { clientId },
          select: { id: true, kind: true, status: true, amount: true, currency: true, postedAt: true },
        }),
        this.prisma.handover.findMany({
          where: { clientId },
          select: { id: true, projectId: true, status: true },
        }),
        this.prisma.dailyReport.findMany({
          where: { clientId },
          select: { id: true, projectId: true, reportDate: true, summary: true },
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
        paymentSchedule: c.paymentSchedule,
        totalAmount: { amount: c.totalAmount.toFixed(4), currency: c.currency },
      })),
      projects,
      changeOrders: changeOrders.map((row) => ({
        id: row.id,
        title: row.title,
        status: row.status,
        amountDelta: { amount: row.amountDelta.toFixed(4), currency: row.currency },
      })),
      transactions: transactions.map((row) => ({
        id: row.id,
        kind: row.kind,
        status: row.status,
        postedAt: row.postedAt,
        amount: { amount: row.amount.toFixed(4), currency: row.currency },
      })),
      handovers,
      dailyReports,
    };
  }

  @Get('contracts/:id')
  @Roles('CLIENT')
  async contract(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    const clientId = this.requireClient(user);
    const row = await this.prisma.contract.findUnique({ where: { id } });
    if (!row || row.clientId !== clientId) {
      throw new DomainError('NOT_FOUND', 'Contract not found');
    }
    return {
      id: row.id,
      status: row.status,
      scopeSummary: row.scopeSummary,
      paymentSchedule: row.paymentSchedule,
      totalAmount: { amount: row.totalAmount.toFixed(4), currency: row.currency },
    };
  }

  private requireClient(user: AuthUserDto) {
    if (!user.clientId) throw new DomainError('FORBIDDEN', 'Client user has no client id');
    return user.clientId;
  }
}
