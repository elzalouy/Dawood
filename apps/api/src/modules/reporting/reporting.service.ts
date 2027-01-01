import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';
import { moneyJson } from '../../common/money';

const DELAY_DAYS = 7;
const DONE_WORK = ['COMPLETED', 'APPROVED'] as const;

@Injectable()
export class ReportingService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') return this.clientDashboard(actor, companyId);
    if (actor.role === 'FINANCE_ACCOUNTANT') return this.financeDashboard(companyId);
    if (actor.role === 'QUALITY_PROCUREMENT_ENGINEER') return this.qualityDashboard(companyId);
    if (actor.role === 'INTERIOR_DESIGN_ENGINEER') return this.designDashboard(companyId);
    if (actor.role === 'EXECUTION_TEAM_WORKER') return this.workerDashboard(actor, companyId);
    return this.managementDashboard(companyId);
  }

  private delaySince() {
    return new Date(Date.now() - DELAY_DAYS * 24 * 60 * 60 * 1000);
  }

  private async moneyTotals(companyId: string, clientId?: string) {
    const contracts = await this.prisma.contract.findMany({
      where: { companyId, ...(clientId ? { clientId } : {}) },
      include: { installments: true },
    });
    let outstanding = new Prisma.Decimal(0);
    let collected = new Prisma.Decimal(0);
    for (const contract of contracts) {
      const paid = contract.installments.reduce(
        (sum, item) => sum.add(item.paidAmount),
        new Prisma.Decimal(0),
      );
      collected = collected.add(paid);
      outstanding = outstanding.add(contract.currentAmount.sub(paid));
    }
    const posted = await this.prisma.financialTransaction.findMany({
      where: {
        companyId,
        status: 'POSTED',
        ...(clientId ? { clientId } : {}),
      },
    });
    const supplierPayments = posted
      .filter((row) => row.kind === 'SUPPLIER_PAYMENT')
      .reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    const expenses = posted
      .filter((row) => row.kind === 'EXPENSE')
      .reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    return {
      outstanding: moneyJson(outstanding, 'EGP'),
      collected: moneyJson(collected, 'EGP'),
      supplierPayments: moneyJson(supplierPayments, 'EGP'),
      expenses: moneyJson(expenses, 'EGP'),
    };
  }

  private async delayCounts(companyId: string, assignedTo?: string, clientId?: string) {
    const since = this.delaySince();
    const [delayedWorkItems, overdueInstallments, openProjects] = await Promise.all([
      this.prisma.workItem.count({
        where: {
          companyId,
          status: { notIn: [...DONE_WORK] },
          updatedAt: { lt: since },
          ...(assignedTo ? { assignedTo } : {}),
          ...(clientId ? { clientId } : {}),
        },
      }),
      this.prisma.contractInstallment.count({
        where: {
          companyId,
          status: { in: ['PENDING', 'PARTIAL'] },
          dueRule: 'DAYS_AFTER_SIGN',
          contract: {
            status: { in: ['CONTRACT_SIGNED', 'AWAITING_INITIAL_PAYMENT', 'READY_FOR_EXECUTION', 'IN_PROGRESS'] },
            ...(clientId ? { clientId } : {}),
          },
        },
      }),
      this.prisma.project.count({
        where: { companyId, status: 'OPEN', ...(clientId ? { clientId } : {}) },
      }),
    ]);
    return { delayedWorkItems, overdueInstallments, openProjects };
  }

  private async clientDashboard(actor: AuthUserDto, companyId: string) {
    const clientId = actor.clientId ?? '';
    const [properties, designs, quotations, contracts, projects] = await Promise.all([
      this.prisma.property.count({ where: { companyId, clientId } }),
      this.prisma.designPackage.count({
        where: {
          companyId,
          clientId,
          status: { in: ['PENDING_CLIENT_APPROVAL', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'] },
        },
      }),
      this.prisma.quotation.count({
        where: { companyId, clientId, status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } },
      }),
      this.prisma.contract.count({ where: { companyId, clientId } }),
      this.prisma.project.count({ where: { companyId, clientId } }),
    ]);
    return {
      source: 'database',
      scope: 'client',
      role: actor.role,
      counts: { properties, designs, quotations, contracts, projects },
      money: await this.moneyTotals(companyId, clientId),
      delays: await this.delayCounts(companyId, undefined, clientId),
    };
  }

  private async managementDashboard(companyId: string) {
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
      this.prisma.user.count({ where: { companyId } }),
      this.prisma.lead.count({ where: { companyId } }),
      this.prisma.customer.count({ where: { companyId } }),
      this.prisma.property.count({ where: { companyId } }),
      this.prisma.siteInspection.count({ where: { companyId } }),
      this.prisma.designPackage.count({ where: { companyId } }),
      this.prisma.quotation.count({ where: { companyId } }),
      this.prisma.contract.count({ where: { companyId } }),
      this.prisma.project.count({ where: { companyId } }),
      this.prisma.purchaseRecord.count({ where: { companyId } }),
      this.prisma.qualityCheck.count({ where: { companyId } }),
      this.prisma.financialTransaction.count({ where: { companyId } }),
      this.prisma.dailyReport.count({ where: { companyId } }),
      this.prisma.changeOrder.count({ where: { companyId } }),
      this.prisma.handover.count({ where: { companyId } }),
    ]);
    return {
      source: 'database',
      scope: 'staff',
      role: 'MANAGEMENT',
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
      money: await this.moneyTotals(companyId),
      delays: await this.delayCounts(companyId),
    };
  }

  private async financeDashboard(companyId: string) {
    const [contracts, transactions, purchases, changeOrders] = await Promise.all([
      this.prisma.contract.count({ where: { companyId } }),
      this.prisma.financialTransaction.count({ where: { companyId } }),
      this.prisma.purchaseRecord.count({ where: { companyId } }),
      this.prisma.changeOrder.count({ where: { companyId } }),
    ]);
    return {
      source: 'database',
      scope: 'staff',
      role: 'FINANCE_ACCOUNTANT',
      counts: { contracts, transactions, purchases, changeOrders },
      money: await this.moneyTotals(companyId),
      delays: await this.delayCounts(companyId),
    };
  }

  private async qualityDashboard(companyId: string) {
    const [inspections, qualityChecks, purchases, handovers, pendingInspection, failedQuality] =
      await Promise.all([
        this.prisma.siteInspection.count({ where: { companyId } }),
        this.prisma.qualityCheck.count({ where: { companyId } }),
        this.prisma.purchaseRecord.count({ where: { companyId } }),
        this.prisma.handover.count({ where: { companyId } }),
        this.prisma.workItem.count({ where: { companyId, status: 'PENDING_INSPECTION' } }),
        this.prisma.qualityCheck.count({
          where: { companyId, status: { in: ['FAILED', 'REQUIRES_REWORK'] } },
        }),
      ]);
    return {
      source: 'database',
      scope: 'staff',
      role: 'QUALITY_PROCUREMENT_ENGINEER',
      counts: { inspections, qualityChecks, purchases, handovers, pendingInspection, failedQuality },
      money: await this.moneyTotals(companyId),
      delays: await this.delayCounts(companyId),
    };
  }

  private async designDashboard(companyId: string) {
    const [properties, inspections, designs, pendingClient] = await Promise.all([
      this.prisma.property.count({ where: { companyId } }),
      this.prisma.siteInspection.count({ where: { companyId } }),
      this.prisma.designPackage.count({ where: { companyId } }),
      this.prisma.designPackage.count({ where: { companyId, status: 'PENDING_CLIENT_APPROVAL' } }),
    ]);
    return {
      source: 'database',
      scope: 'staff',
      role: 'INTERIOR_DESIGN_ENGINEER',
      counts: { properties, inspections, designs, pendingClient },
      money: await this.moneyTotals(companyId),
      delays: await this.delayCounts(companyId),
    };
  }

  private async workerDashboard(actor: AuthUserDto, companyId: string) {
    const [assignedWork, dailyReports] = await Promise.all([
      this.prisma.workItem.count({ where: { companyId, assignedTo: actor.id } }),
      this.prisma.dailyReport.count({ where: { companyId, authorId: actor.id } }),
    ]);
    return {
      source: 'database',
      scope: 'staff',
      role: actor.role,
      counts: { assignedWork, dailyReports },
      money: await this.moneyTotals(companyId),
      delays: await this.delayCounts(companyId, actor.id),
    };
  }
}
