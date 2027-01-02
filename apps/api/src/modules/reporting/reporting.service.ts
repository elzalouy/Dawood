import { Injectable } from "@nestjs/common";
import { AuthUserDto } from "@dawood/contracts";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { companyIdOf } from "../../common/tenant";
import { moneyJson } from "../../common/money";
import { PermissionResolverService } from "../identity/application/permission-resolver.service";

const DELAY_DAYS = 7;
const DONE_WORK = ["COMPLETED", "APPROVED"] as const;

@Injectable()
export class ReportingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: PermissionResolverService,
  ) {}

  async dashboard(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const permissions = actor.permissions?.length
      ? actor.permissions
      : (await this.resolver.resolve(actor.id, companyId)).permissions;
    if (actor.clientId || actor.role === "CLIENT") {
      return this.clientDashboard(actor, companyId, permissions);
    }
    return this.staffDashboard(actor, companyId, permissions);
  }

  private has(permissions: readonly string[], code: string) {
    return permissions.includes(code);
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
        status: "POSTED",
        ...(clientId ? { clientId } : {}),
      },
    });
    const supplierPayments = posted
      .filter((row) => row.kind === "SUPPLIER_PAYMENT")
      .reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    const expenses = posted
      .filter((row) => row.kind === "EXPENSE")
      .reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    return {
      outstanding: moneyJson(outstanding, "EGP"),
      collected: moneyJson(collected, "EGP"),
      supplierPayments: moneyJson(supplierPayments, "EGP"),
      expenses: moneyJson(expenses, "EGP"),
    };
  }

  private async delayCounts(
    companyId: string,
    permissions: readonly string[],
    assignedTo?: string,
    clientId?: string,
  ) {
    const since = this.delaySince();
    const [delayedWorkItems, overdueInstallments, openProjects] =
      await Promise.all([
        this.has(permissions, "dashboard.project_metrics.read")
          ? this.prisma.workItem.count({
              where: {
                companyId,
                status: { notIn: [...DONE_WORK] },
                updatedAt: { lt: since },
                ...(assignedTo ? { assignedTo } : {}),
                ...(clientId ? { clientId } : {}),
              },
            })
          : Promise.resolve(undefined),
        this.has(permissions, "dashboard.financial_metrics.read")
          ? this.prisma.contractInstallment.count({
              where: {
                companyId,
                status: { in: ["PENDING", "PARTIAL"] },
                dueRule: "DAYS_AFTER_SIGN",
                contract: {
                  status: {
                    in: [
                      "CONTRACT_SIGNED",
                      "AWAITING_INITIAL_PAYMENT",
                      "READY_FOR_EXECUTION",
                      "IN_PROGRESS",
                    ],
                  },
                  ...(clientId ? { clientId } : {}),
                },
              },
            })
          : Promise.resolve(undefined),
        this.has(permissions, "dashboard.project_metrics.read")
          ? this.prisma.project.count({
              where: {
                companyId,
                status: "OPEN",
                ...(clientId ? { clientId } : {}),
              },
            })
          : Promise.resolve(undefined),
      ]);
    return {
      ...(delayedWorkItems === undefined ? {} : { delayedWorkItems }),
      ...(overdueInstallments === undefined ? {} : { overdueInstallments }),
      ...(openProjects === undefined ? {} : { openProjects }),
    };
  }

  private async clientDashboard(
    actor: AuthUserDto,
    companyId: string,
    permissions: readonly string[],
  ) {
    const clientId = actor.clientId ?? "";
    const counts: Record<string, number> = {};
    if (this.has(permissions, "properties.read")) {
      counts.properties = await this.prisma.property.count({
        where: { companyId, clientId },
      });
    }
    if (this.has(permissions, "designs.read")) {
      counts.designs = await this.prisma.designPackage.count({
        where: {
          companyId,
          clientId,
          status: {
            in: [
              "PENDING_CLIENT_APPROVAL",
              "APPROVED",
              "REJECTED",
              "REVISION_REQUESTED",
            ],
          },
        },
      });
    }
    if (this.has(permissions, "dashboard.sales_metrics.read")) {
      counts.quotations = await this.prisma.quotation.count({
        where: {
          companyId,
          clientId,
          status: { in: ["SENT", "ACCEPTED", "REJECTED"] },
        },
      });
      counts.contracts = await this.prisma.contract.count({
        where: { companyId, clientId },
      });
    }
    if (this.has(permissions, "dashboard.project_metrics.read")) {
      counts.projects = await this.prisma.project.count({
        where: { companyId, clientId },
      });
    }
    return {
      source: "database",
      scope: "client",
      role: actor.role,
      counts,
      ...(this.has(permissions, "dashboard.financial_metrics.read")
        ? { money: await this.moneyTotals(companyId, clientId) }
        : {}),
      delays: await this.delayCounts(
        companyId,
        permissions,
        undefined,
        clientId,
      ),
    };
  }

  private async staffDashboard(
    actor: AuthUserDto,
    companyId: string,
    permissions: readonly string[],
  ) {
    const counts: Record<string, number> = {};
    if (this.has(permissions, "dashboard.user_metrics.read")) {
      counts.users = await this.prisma.user.count({ where: { companyId } });
    }
    if (this.has(permissions, "dashboard.sales_metrics.read")) {
      counts.leads = await this.prisma.lead.count({ where: { companyId } });
      counts.customers = await this.prisma.customer.count({
        where: { companyId },
      });
      counts.quotations = await this.prisma.quotation.count({
        where: { companyId },
      });
      counts.contracts = await this.prisma.contract.count({
        where: { companyId },
      });
      counts.changeOrders = await this.prisma.changeOrder.count({
        where: { companyId },
      });
    }
    if (this.has(permissions, "properties.read")) {
      counts.properties = await this.prisma.property.count({
        where: { companyId },
      });
    }
    if (this.has(permissions, "dashboard.quality_metrics.read")) {
      counts.inspections = await this.prisma.siteInspection.count({
        where: { companyId },
      });
      counts.qualityChecks = await this.prisma.qualityCheck.count({
        where: { companyId },
      });
      counts.pendingInspection = await this.prisma.workItem.count({
        where: { companyId, status: "PENDING_INSPECTION" },
      });
      counts.failedQuality = await this.prisma.qualityCheck.count({
        where: { companyId, status: { in: ["FAILED", "REQUIRES_REWORK"] } },
      });
      counts.handovers = await this.prisma.handover.count({
        where: { companyId },
      });
    }
    if (
      this.has(permissions, "designs.read") &&
      !this.has(permissions, "dashboard.quality_metrics.read")
    ) {
      counts.properties =
        counts.properties ??
        (await this.prisma.property.count({ where: { companyId } }));
      counts.inspections = await this.prisma.siteInspection.count({
        where: { companyId },
      });
      counts.designs = await this.prisma.designPackage.count({
        where: { companyId },
      });
      counts.pendingClient = await this.prisma.designPackage.count({
        where: { companyId, status: "PENDING_CLIENT_APPROVAL" },
      });
    } else if (this.has(permissions, "designs.read")) {
      counts.designs = await this.prisma.designPackage.count({
        where: { companyId },
      });
    }
    if (this.has(permissions, "dashboard.project_metrics.read")) {
      if (actor.role === "EXECUTION_TEAM_WORKER") {
        counts.assignedWork = await this.prisma.workItem.count({
          where: { companyId, assignedTo: actor.id },
        });
        counts.dailyReports = await this.prisma.dailyReport.count({
          where: { companyId, authorId: actor.id },
        });
      } else {
        counts.projects = await this.prisma.project.count({
          where: { companyId },
        });
        counts.dailyReports = await this.prisma.dailyReport.count({
          where: { companyId },
        });
      }
    }
    if (this.has(permissions, "dashboard.procurement_metrics.read")) {
      counts.purchases = await this.prisma.purchaseRecord.count({
        where: { companyId },
      });
    }
    if (this.has(permissions, "dashboard.financial_metrics.read")) {
      counts.transactions = await this.prisma.financialTransaction.count({
        where: { companyId },
      });
    }
    if (this.has(permissions, "dashboard.workforce_metrics.read")) {
      counts.workers = await this.prisma.worker.count({ where: { companyId } });
    }
    return {
      source: "database",
      scope: "staff",
      role: actor.role,
      counts,
      ...(this.has(permissions, "dashboard.financial_metrics.read")
        ? { money: await this.moneyTotals(companyId) }
        : {}),
      delays: await this.delayCounts(
        companyId,
        permissions,
        actor.role === "EXECUTION_TEAM_WORKER" ? actor.id : undefined,
      ),
    };
  }
}
