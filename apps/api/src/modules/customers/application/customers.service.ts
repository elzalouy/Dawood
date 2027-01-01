import { Injectable } from '@nestjs/common';
import { AuthUserDto, LeadStatus } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../shared/audit.service';
import { OutboxService } from '../../../shared/outbox.service';

const ALLOWED: Record<LeadStatus, LeadStatus[]> = {
  NEW: ['CONTACTED', 'REJECTED', 'CANCELLED'],
  CONTACTED: ['QUALIFIED', 'REJECTED', 'CANCELLED'],
  QUALIFIED: ['SITE_VISIT_SCHEDULED', 'CONVERTED', 'REJECTED', 'CANCELLED'],
  SITE_VISIT_SCHEDULED: ['SITE_VISIT_COMPLETED', 'REJECTED', 'CANCELLED'],
  SITE_VISIT_COMPLETED: ['QUOTATION_IN_PROGRESS', 'CONVERTED', 'REJECTED', 'CANCELLED'],
  QUOTATION_IN_PROGRESS: ['CONVERTED', 'REJECTED', 'CANCELLED'],
  CONVERTED: [],
  REJECTED: [],
  CANCELLED: [],
};

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  listLeads() {
    return this.prisma.lead.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async getLead(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new DomainError('LEAD_NOT_FOUND', 'Lead not found');
    return lead;
  }

  async createLead(
    actor: AuthUserDto,
    input: { fullName: string; phone: string; email?: string; source?: string; siteAddress?: string },
  ) {
    return this.prisma.lead.create({
      data: { ...input, createdById: actor.id, status: 'NEW' },
    });
  }

  async updateLead(
    _actor: AuthUserDto,
    id: string,
    input: { fullName?: string; phone?: string; email?: string; source?: string; siteAddress?: string },
  ) {
    const lead = await this.getLead(id);
    return this.prisma.lead.update({
      where: { id },
      data: {
        fullName: input.fullName ?? lead.fullName,
        phone: input.phone ?? lead.phone,
        email: input.email === undefined ? lead.email : input.email,
        source: input.source === undefined ? lead.source : input.source,
        siteAddress: input.siteAddress === undefined ? lead.siteAddress : input.siteAddress,
      },
    });
  }

  async changeLeadStatus(actor: AuthUserDto, id: string, status: LeadStatus, reason?: string) {
    const lead = await this.getLead(id);
    if (!ALLOWED[lead.status].includes(status)) {
      throw new DomainError('LEAD_GATE', `Cannot move lead from ${lead.status} to ${status}`);
    }
    if ((status === 'REJECTED' || status === 'CANCELLED') && !reason) {
      throw new DomainError('REASON_REQUIRED', 'Rejected or cancelled leads need a reason');
    }
    if (status === 'SITE_VISIT_SCHEDULED' && !lead.siteAddress) {
      const property = lead.customerId
        ? await this.prisma.property.findFirst({ where: { customerId: lead.customerId } })
        : null;
      if (!property) {
        throw new DomainError('LEAD_GATE', 'Site visit needs a property or a recorded site address');
      }
    }
    if (status === 'SITE_VISIT_COMPLETED') {
      const done = await this.prisma.siteInspection.findFirst({
        where: {
          status: 'COMPLETED',
          property: lead.customerId ? { customerId: lead.customerId } : undefined,
        },
      });
      if (!done && !lead.customerId) {
        throw new DomainError('LEAD_GATE', 'Site visit completed needs a completed inspection');
      }
      if (!done) {
        throw new DomainError('LEAD_GATE', 'Site visit completed needs a completed inspection');
      }
    }
    if (status === 'QUOTATION_IN_PROGRESS') {
      if (!lead.customerId) {
        throw new DomainError('LEAD_GATE', 'Quotation work needs a converted customer');
      }
      const approved = await this.prisma.designPackage.findFirst({
        where: { clientId: lead.customerId, status: 'APPROVED' },
      });
      if (!approved) {
        throw new DomainError('LEAD_GATE', 'Quotation cannot start before Client Approval of design');
      }
    }
    return this.prisma.lead.update({
      where: { id },
      data: { status, rejectReason: reason ?? lead.rejectReason },
    });
  }

  async convertLead(actor: AuthUserDto, id: string) {
    const lead = await this.getLead(id);
    const convertible: LeadStatus[] = [
      'QUALIFIED',
      'SITE_VISIT_SCHEDULED',
      'SITE_VISIT_COMPLETED',
      'QUOTATION_IN_PROGRESS',
    ];
    if (!convertible.includes(lead.status)) {
      throw new DomainError('LEAD_GATE', 'Convert is allowed at or after QUALIFIED');
    }
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.create({
        data: {
          fullName: lead.fullName,
          phone: lead.phone,
          email: lead.email,
        },
      });
      const updated = await tx.lead.update({
        where: { id: lead.id },
        data: { status: 'CONVERTED', customerId: customer.id },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'lead.converted',
        aggregateType: 'Lead',
        aggregateId: lead.id,
        payload: { leadId: lead.id, customerId: customer.id },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'LEAD_CONVERTED',
        resource: 'lead',
        resourceId: lead.id,
        detail: { customerId: customer.id },
      });
      return { lead: updated, customer };
    });
  }

  listCustomers(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.customer.findMany({ where: { id: actor.clientId ?? '' } });
    }
    return this.prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async getCustomer(actor: AuthUserDto, id: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new DomainError('CUSTOMER_NOT_FOUND', 'Customer not found');
    if (actor.role === 'CLIENT' && actor.clientId !== customer.id) {
      await this.audit.record(this.prisma, {
        actorId: actor.id,
        action: 'CLIENT_ISOLATION_DENIED',
        resource: 'customer',
        resourceId: id,
      });
      throw new DomainError('NOT_FOUND', 'Customer not found');
    }
    if (actor.role === 'CLIENT') {
      return { id: customer.id, fullName: customer.fullName, phone: customer.phone, email: customer.email };
    }
    return customer;
  }

  async updateCustomer(
    actor: AuthUserDto,
    id: string,
    input: { fullName?: string; phone?: string; email?: string; notes?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit customer records');
    }
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new DomainError('CUSTOMER_NOT_FOUND', 'Customer not found');
    return this.prisma.customer.update({
      where: { id },
      data: {
        fullName: input.fullName ?? customer.fullName,
        phone: input.phone ?? customer.phone,
        email: input.email === undefined ? customer.email : input.email,
        notes: input.notes === undefined ? customer.notes : input.notes,
      },
    });
  }
}
