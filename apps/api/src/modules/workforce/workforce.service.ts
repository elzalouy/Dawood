import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkforceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const workers = await this.prisma.worker.findMany({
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
      if (actor.role === 'EXECUTION_TEAM_WORKER') return base;
      return {
        ...base,
        salaryAmount: worker.salaryAmount ? worker.salaryAmount.toFixed(4) : null,
        salaryCurrency: worker.salaryCurrency,
      };
    });
  }

  async create(input: { fullName: string; trade?: string; userId?: string; salaryAmount?: string }) {
    if (input.userId) {
      const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
      if (!user || user.role !== 'EXECUTION_TEAM_WORKER') {
        throw new DomainError('WORKFORCE_GATE', 'Worker user must have Execution Team / Worker role');
      }
    }
    const salary = input.salaryAmount ? Money.from(input.salaryAmount, 'EGP') : null;
    return this.prisma.worker.create({
      data: {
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
    const worker = await this.prisma.worker.findUnique({ where: { id } });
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

  async assign(workerId: string, projectId: string) {
    const worker = await this.prisma.worker.findUnique({ where: { id: workerId } });
    if (!worker) throw new DomainError('WORKER_NOT_FOUND', 'Worker not found');
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    return this.prisma.workerAssignment.upsert({
      where: { workerId_projectId: { workerId, projectId } },
      update: {},
      create: { workerId, projectId },
    });
  }
}
