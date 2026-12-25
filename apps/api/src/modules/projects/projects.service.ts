import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  list(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.project.findMany({ where: { clientId: actor.clientId ?? '' } });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.project.findMany({
        where: { workItems: { some: { assignedTo: actor.id } } },
      });
    }
    return this.prisma.project.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(contractId: string, name: string) {
    const contract = await this.prisma.contract.findUnique({ where: { id: contractId } });
    if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    if (contract.status !== 'READY_FOR_EXECUTION') {
      throw new DomainError('PROJECT_GATE', 'Project cannot open unless Contract is READY_FOR_EXECUTION');
    }
    return this.prisma.project.create({
      data: { contractId: contract.id, clientId: contract.clientId, name, status: 'OPEN' },
    });
  }

  listWorkItems(actor: AuthUserDto) {
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.workItem.findMany({ where: { assignedTo: actor.id } });
    }
    if (actor.role === 'CLIENT') {
      return this.prisma.workItem.findMany({
        where: { clientId: actor.clientId ?? '' },
        select: { id: true, projectId: true, title: true, status: true },
      });
    }
    return this.prisma.workItem.findMany({ orderBy: { createdAt: 'desc' } });
  }

  listHandovers(actor: AuthUserDto) {
    return this.prisma.handover.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '' } : undefined,
    });
  }
}
