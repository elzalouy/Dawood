CREATE TYPE "DocumentVisibility" AS ENUM ('INTERNAL', 'CLIENT');
CREATE TYPE "DocumentStorageDriver" AS ENUM ('LOCAL', 'S3');

ALTER TABLE "documents" ADD COLUMN "storageDriver" "DocumentStorageDriver" NOT NULL DEFAULT 'LOCAL';
ALTER TABLE "documents" ADD COLUMN "visibility" "DocumentVisibility" NOT NULL DEFAULT 'INTERNAL';

UPDATE "documents"
SET "visibility" = 'CLIENT'
WHERE "createdById" IN (SELECT "id" FROM "users" WHERE "role" = 'CLIENT');

ALTER TABLE "notifications" ADD COLUMN "outboxEventId" UUID;
ALTER TABLE "notifications" ADD COLUMN "eventType" TEXT;

DELETE FROM "notifications" WHERE "userId" NOT IN (SELECT "id" FROM "users");

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "notifications_outboxEventId_userId_key" ON "notifications"("outboxEventId", "userId");
