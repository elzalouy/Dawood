import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';

@Injectable()
export class WorkforceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const workers = await this.prisma.worker.findMany({
      where: { companyId: companyIdOf(actor) },
      orderBy: { fullName: 'asc' },
      include: { assignments: true },
    });
    return workers.map((worker) => {
      const base = {
        id: worker.id,
        fullName: worker.fullName,
        trade: worker.trade,
        userId: worker.userId,
        assignments: worker.assignments.map((row) => ({ projectId: row.projectId, assignedAt: row.assignedAt })),
      };
      if (!actor.permissions?.includes('workforce.salary.read')) return base;
      return {
        ...base,
        salaryAmount: worker.salaryAmount ? worker.salaryAmount.toFixed(4) : null,
        salaryCurrency: worker.salaryCurrency,
      };
    });
  }

  async lookup(actor: AuthUserDto) {
    return this.prisma.worker.findMany({
      where: { companyId: companyIdOf(actor) },
      orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, trade: true },
    });
  }

  async create(
    actor: AuthUserDto,
    input: { fullName: string; trade?: string; userId?: string; salaryAmount?: string },
  ) {
    const companyId = companyIdOf(actor);
    if (input.userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: input.userId, companyId },
      });
      if (!user || user.role !== 'EXECUTION_TEAM_WORKER') {
        throw new DomainError('WORKFORCE_GATE', 'Worker user must have Execution Team / Worker role');
      }
    }
    const salary = input.salaryAmount ? Money.from(input.salaryAmount, 'EGP') : null;
    return this.prisma.worker.create({
      data: {
        companyId,
        fullName: input.fullName,
        trade: input.trade,
        userId: input.userId,
        salaryAmount: salary ? new Prisma.Decimal(salary.amount) : null,
      },
    });
  }

  async update(
    actor: AuthUserDto,
    id: string,
    input: { fullName?: string; trade?: string; salaryAmount?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const worker = await this.prisma.worker.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!worker) throw new DomainError('WORKER_NOT_FOUND', 'Worker not found');
    const salary =
      input.salaryAmount === undefined
        ? worker.salaryAmount
        : input.salaryAmount
          ? new Prisma.Decimal(Money.from(input.salaryAmount, worker.salaryCurrency).amount)
          : null;
    return this.prisma.worker.update({
      where: { id },
      data: {
        fullName: input.fullName ?? worker.fullName,
        trade: input.trade === undefined ? worker.trade : input.trade,
        salaryAmount: salary,
      },
    });
  }

  async assign(actor: AuthUserDto, workerId: string, projectId: string) {
    const companyId = companyIdOf(actor);
    const worker = await this.prisma.worker.findFirst({ where: { id: workerId, companyId } });
    if (!worker) throw new DomainError('WORKER_NOT_FOUND', 'Worker not found');
    const project = await this.prisma.project.findFirst({ where: { id: projectId, companyId } });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    return this.prisma.workerAssignment.upsert({
      where: { workerId_projectId: { workerId, projectId } },
      update: {},
      create: { companyId, workerId, projectId },
    });
  }
}
