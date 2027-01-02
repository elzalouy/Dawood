import { Controller, Get, Param } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';

@Controller('portal')
export class PortalController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @RequirePermissions('portal.read')
  async summary(@CurrentUser() user: AuthUserDto) {
    const clientId = this.requireClient(user);
    const companyId = companyIdOf(user);
    const [customer, properties, designs, quotations, contracts, projects, changeOrders, transactions, handovers, dailyReports] =
      await Promise.all([
        this.prisma.customer.findFirst({
          where: { id: clientId, companyId },
          select: { id: true, fullName: true, phone: true, email: true },
        }),
        this.prisma.property.findMany({
          where: { companyId, clientId },
          select: { id: true, name: true, address: true, city: true, unitLabel: true },
        }),
        this.prisma.designPackage.findMany({
          where: {
            companyId,
            clientId,
            status: { in: ['PENDING_CLIENT_APPROVAL', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'] },
          },
          select: { id: true, title: true, status: true, revision: true, summary: true },
        }),
        this.prisma.quotation.findMany({
          where: { companyId, clientId, status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } },
          select: {
            id: true,
            status: true,
            sellTotal: true,
            subtotal: true,
            taxAmount: true,
            taxRate: true,
            currency: true,
            version: true,
          },
        }),
        this.prisma.contract.findMany({
          where: { companyId, clientId },
          select: {
            id: true,
            status: true,
            totalAmount: true,
            currentAmount: true,
            subtotal: true,
            taxAmount: true,
            taxRate: true,
            currency: true,
            scopeSummary: true,
            paymentSchedule: true,
            installments: {
              orderBy: { sequence: 'asc' },
              select: { id: true, sequence: true, label: true, amount: true, paidAmount: true, status: true },
            },
          },
        }),
        this.prisma.project.findMany({
          where: { companyId, clientId },
          select: { id: true, name: true, status: true },
        }),
        this.prisma.changeOrder.findMany({
          where: { companyId, clientId, clientFacing: true },
          select: { id: true, title: true, status: true, amountDelta: true, currency: true },
        }),
        this.prisma.financialTransaction.findMany({
          where: { companyId, clientId, status: { in: ['POSTED', 'REVERSED'] } },
          select: { id: true, kind: true, status: true, amount: true, currency: true, postedAt: true },
        }),
        this.prisma.handover.findMany({
          where: { companyId, clientId },
          select: { id: true, projectId: true, status: true },
        }),
        this.prisma.dailyReport.findMany({
          where: { companyId, clientId },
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
        subtotal: { amount: q.subtotal.toFixed(4), currency: q.currency },
        taxRate: q.taxRate.toFixed(4),
        taxAmount: { amount: q.taxAmount.toFixed(4), currency: q.currency },
        sellTotal: { amount: q.sellTotal.toFixed(4), currency: q.currency },
      })),
      contracts: contracts.map((c) => ({
        id: c.id,
        status: c.status,
        scopeSummary: c.scopeSummary,
        paymentSchedule: c.paymentSchedule,
        subtotal: { amount: c.subtotal.toFixed(4), currency: c.currency },
        taxRate: c.taxRate.toFixed(4),
        taxAmount: { amount: c.taxAmount.toFixed(4), currency: c.currency },
        totalAmount: { amount: c.totalAmount.toFixed(4), currency: c.currency },
        currentAmount: { amount: c.currentAmount.toFixed(4), currency: c.currency },
        installments: c.installments.map((item) => ({
          id: item.id,
          sequence: item.sequence,
          label: item.label,
          status: item.status,
          amount: { amount: item.amount.toFixed(4), currency: c.currency },
          paidAmount: { amount: item.paidAmount.toFixed(4), currency: c.currency },
        })),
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
  @RequirePermissions('portal.read')
  async contract(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    const clientId = this.requireClient(user);
    const row = await this.prisma.contract.findFirst({
      where: { id, companyId: companyIdOf(user) },
    });
    if (!row || row.clientId !== clientId) {
      throw new DomainError('NOT_FOUND', 'Contract not found');
    }
    const installments = await this.prisma.contractInstallment.findMany({
      where: { contractId: row.id, companyId: companyIdOf(user) },
      orderBy: { sequence: 'asc' },
    });
    return {
      id: row.id,
      status: row.status,
      scopeSummary: row.scopeSummary,
      paymentSchedule: row.paymentSchedule,
      totalAmount: { amount: row.totalAmount.toFixed(4), currency: row.currency },
      currentAmount: { amount: row.currentAmount.toFixed(4), currency: row.currency },
      installments: installments.map((item) => ({
        id: item.id,
        sequence: item.sequence,
        label: item.label,
        status: item.status,
        amount: { amount: item.amount.toFixed(4), currency: row.currency },
        paidAmount: { amount: item.paidAmount.toFixed(4), currency: row.currency },
      })),
    };
  }

  private requireClient(user: AuthUserDto) {
    if (!user.clientId) throw new DomainError('FORBIDDEN', 'Client user has no client id');
    return user.clientId;
  }
}
