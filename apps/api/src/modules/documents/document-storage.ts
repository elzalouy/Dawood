import { DomainError } from '@dawood/shared-kernel';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';

export type StoredObject = {
  stream: Readable;
};

export interface DocumentStorage {
  readonly driver: 'LOCAL' | 'S3';
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredObject>;
}

export class LocalDocumentStorage implements DocumentStorage {
  readonly driver = 'LOCAL' as const;
  private readonly root: string;

  constructor(root = join(process.cwd(), '../../storage/uploads')) {
    this.root = root;
    mkdirSync(this.root, { recursive: true });
  }

  async put(key: string, bytes: Buffer): Promise<void> {
    writeFileSync(join(this.root, key), bytes);
  }

  async get(key: string): Promise<StoredObject> {
    const path = join(this.root, key);
    if (!existsSync(path)) {
      throw new DomainError('DOCUMENT_NOT_FOUND', 'Stored file bytes are missing');
    }
    return { stream: createReadStream(path) };
  }
}

export class S3DocumentStorage implements DocumentStorage {
  readonly driver = 'S3' as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const bucket = process.env.S3_BUCKET;
    if (!bucket) {
      throw new DomainError('STORAGE_CONFIG', 'S3_BUCKET is required when DOCUMENT_STORAGE=s3');
    }
    this.bucket = bucket;
    this.client = new S3Client({
      region: process.env.S3_REGION ?? 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials:
        process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY
          ? {
              accessKeyId: process.env.S3_ACCESS_KEY,
              secretAccessKey: process.env.S3_SECRET_KEY,
            }
          : undefined,
    });
  }

  async put(key: string, bytes: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
    );
  }

  async get(key: string): Promise<StoredObject> {
    const result = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    if (!result.Body) {
      throw new DomainError('DOCUMENT_NOT_FOUND', 'Stored file bytes are missing');
    }
    return { stream: result.Body as Readable };
  }
}

export function createDocumentStorage(): DocumentStorage {
  const mode = (process.env.DOCUMENT_STORAGE ?? 'local').toLowerCase();
  if (mode === 's3') return new S3DocumentStorage();
  return new LocalDocumentStorage();
}

export function storageForDriver(driver: 'LOCAL' | 'S3'): DocumentStorage {
  if (driver === 'S3') return new S3DocumentStorage();
  return new LocalDocumentStorage();
}
