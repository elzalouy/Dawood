import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { DocumentVisibility } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';
import { createDocumentStorage, DocumentStorage, storageForDriver } from './document-storage';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
]);
const MAX_BYTES = 5 * 1024 * 1024;
const OWNER_TYPES = new Set([
  'property',
  'design',
  'quotation',
  'contract',
  'project',
  'work_item',
  'handover',
  'customer',
]);

@Injectable()
export class DocumentsService {
  private readonly storage: DocumentStorage;

  constructor(private readonly prisma: PrismaService) {
    this.storage = createDocumentStorage();
  }

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.document.findMany({
      where:
        actor.role === 'CLIENT'
          ? { companyId, clientId: actor.clientId ?? '', visibility: 'CLIENT' }
          : { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toDto(row));
  }

  async upload(
    actor: AuthUserDto,
    file: Express.Multer.File | undefined,
    input: { ownerType: string; ownerId: string; clientId?: string; visibility?: string },
  ) {
    if (!file) throw new DomainError('FILE_REQUIRED', 'A file is required');
    if (file.size > MAX_BYTES) throw new DomainError('FILE_TOO_LARGE', 'File must be 5 MB or smaller');
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      throw new DomainError('FILE_TYPE', 'Allowed types: PDF, JPEG, PNG, plain text');
    }
    const companyId = companyIdOf(actor);
    const owner = await this.requireOwner(companyId, input.ownerType, input.ownerId);
    if (actor.role === 'CLIENT' && owner.clientId !== actor.clientId) {
      throw new DomainError('NOT_FOUND', 'Owner record not found');
    }
    if (input.clientId && owner.clientId && input.clientId !== owner.clientId) {
      throw new DomainError('DOCUMENT_GATE', 'clientId does not match the owner record');
    }
    const visibility: DocumentVisibility =
      actor.role === 'CLIENT' ? 'CLIENT' : input.visibility === 'CLIENT' ? 'CLIENT' : 'INTERNAL';
    if (visibility === 'CLIENT' && !owner.clientId) {
      throw new DomainError('DOCUMENT_GATE', 'A client-visible file needs a customer owner');
    }
    const storageKey = randomUUID();
    await this.storage.put(storageKey, file.buffer, file.mimetype);
    const created = await this.prisma.document.create({
      data: {
        companyId,
        clientId: owner.clientId,
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        fileName: file.originalname,
        contentType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        storageDriver: this.storage.driver,
        visibility,
        createdById: actor.id,
      },
    });
    return this.toDto(created);
  }

  async update(actor: AuthUserDto, id: string, input: { fileName?: string; visibility?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const doc = await this.requireVisible(actor, id);
    const fileName = (input.fileName ?? doc.fileName).trim();
    if (!fileName) throw new DomainError('FILE_REQUIRED', 'A file is required');
    const visibility: DocumentVisibility =
      input.visibility === 'CLIENT' || input.visibility === 'INTERNAL'
        ? input.visibility
        : doc.visibility;
    if (visibility === 'CLIENT' && !doc.clientId) {
      throw new DomainError('DOCUMENT_GATE', 'A client-visible file needs a customer owner');
    }
    const updated = await this.prisma.document.update({
      where: { id },
      data: { fileName, visibility },
    });
    return this.toDto(updated);
  }

  async download(actor: AuthUserDto, id: string) {
    const doc = await this.requireVisible(actor, id);
    const stored = await storageForDriver(doc.storageDriver).get(doc.storageKey);
    return { doc, stream: stored.stream };
  }

  private async requireVisible(actor: AuthUserDto, id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!doc) throw new DomainError('DOCUMENT_NOT_FOUND', 'Document not found');
    if (actor.role === 'CLIENT') {
      if (doc.clientId !== actor.clientId || doc.visibility !== 'CLIENT') {
        throw new DomainError('NOT_FOUND', 'Document not found');
      }
    }
    return doc;
  }

  private async requireOwner(companyId: string, ownerType: string, ownerId: string) {
    if (!OWNER_TYPES.has(ownerType)) {
      throw new DomainError('DOCUMENT_GATE', 'Unknown document owner type');
    }
    if (ownerType === 'property') {
      const row = await this.prisma.property.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'design') {
      const row = await this.prisma.designPackage.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'quotation') {
      const row = await this.prisma.quotation.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'contract') {
      const row = await this.prisma.contract.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'project') {
      const row = await this.prisma.project.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'work_item') {
      const row = await this.prisma.workItem.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    if (ownerType === 'handover') {
      const row = await this.prisma.handover.findFirst({ where: { id: ownerId, companyId } });
      if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
      return { clientId: row.clientId };
    }
    const row = await this.prisma.customer.findFirst({ where: { id: ownerId, companyId } });
    if (!row) throw new DomainError('NOT_FOUND', 'Owner record not found');
    return { clientId: row.id };
  }

  private toDto(row: {
    id: string;
    clientId: string | null;
    ownerType: string;
    ownerId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    visibility: string;
    createdById: string;
    createdAt: Date;
  }) {
    return {
      id: row.id,
      clientId: row.clientId,
      ownerType: row.ownerType,
      ownerId: row.ownerId,
      fileName: row.fileName,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      visibility: row.visibility,
      createdById: row.createdById,
      createdAt: row.createdAt,
    };
  }
}
