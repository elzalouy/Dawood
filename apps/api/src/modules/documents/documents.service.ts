import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
]);
const MAX_BYTES = 5 * 1024 * 1024;

@Injectable()
export class DocumentsService {
  private readonly root = join(process.cwd(), '../../storage/uploads');

  constructor(private readonly prisma: PrismaService) {
    mkdirSync(this.root, { recursive: true });
  }

  list(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.document.findMany({
        where: { clientId: actor.clientId ?? '' },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.document.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async upload(
    actor: AuthUserDto,
    file: Express.Multer.File | undefined,
    input: { ownerType: string; ownerId: string; clientId?: string },
  ) {
    if (!file) throw new DomainError('FILE_REQUIRED', 'A file is required');
    if (file.size > MAX_BYTES) throw new DomainError('FILE_TOO_LARGE', 'File must be 5 MB or smaller');
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      throw new DomainError('FILE_TYPE', 'Allowed types: PDF, JPEG, PNG, plain text');
    }
    let clientId = input.clientId ?? null;
    if (actor.role === 'CLIENT') {
      clientId = actor.clientId;
    }
    const storageKey = randomUUID();
    writeFileSync(join(this.root, storageKey), file.buffer);
    return this.prisma.document.create({
      data: {
        clientId,
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        fileName: file.originalname,
        contentType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        createdById: actor.id,
      },
    });
  }

  async update(actor: AuthUserDto, id: string, input: { fileName?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new DomainError('DOCUMENT_NOT_FOUND', 'Document not found');
    const fileName = (input.fileName ?? doc.fileName).trim();
    if (!fileName) throw new DomainError('FILE_REQUIRED', 'A file is required');
    return this.prisma.document.update({
      where: { id },
      data: { fileName },
    });
  }

  async download(actor: AuthUserDto, id: string) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new DomainError('DOCUMENT_NOT_FOUND', 'Document not found');
    if (actor.role === 'CLIENT' && doc.clientId !== actor.clientId) {
      throw new DomainError('NOT_FOUND', 'Document not found');
    }
    const path = join(this.root, doc.storageKey);
    if (!existsSync(path)) throw new DomainError('DOCUMENT_NOT_FOUND', 'Stored file bytes are missing');
    return { doc, stream: createReadStream(path) };
  }
}
