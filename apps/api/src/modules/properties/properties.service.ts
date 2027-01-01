import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PropertiesService {
  constructor(private readonly prisma: PrismaService) {}

  list(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.property.findMany({
        where: { clientId: actor.clientId ?? '' },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.property.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async get(actor: AuthUserDto, id: string) {
    const property = await this.prisma.property.findUnique({ where: { id } });
    if (!property) throw new DomainError('PROPERTY_NOT_FOUND', 'Property not found');
    if (actor.role === 'CLIENT' && property.clientId !== actor.clientId) {
      throw new DomainError('NOT_FOUND', 'Property not found');
    }
    return property;
  }

  async create(input: { customerId: string; name: string; address: string; city?: string; unitLabel?: string }) {
    const customer = await this.prisma.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) throw new DomainError('CUSTOMER_NOT_FOUND', 'Customer not found');
    return this.prisma.property.create({
      data: {
        customerId: customer.id,
        clientId: customer.id,
        name: input.name,
        address: input.address,
        city: input.city ?? 'Cairo',
        unitLabel: input.unitLabel,
      },
    });
  }

  async update(
    actor: AuthUserDto,
    id: string,
    input: { name?: string; address?: string; city?: string; unitLabel?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const property = await this.get(actor, id);
    return this.prisma.property.update({
      where: { id: property.id },
      data: {
        name: input.name ?? property.name,
        address: input.address ?? property.address,
        city: input.city ?? property.city,
        unitLabel: input.unitLabel === undefined ? property.unitLabel : input.unitLabel,
      },
    });
  }
}
