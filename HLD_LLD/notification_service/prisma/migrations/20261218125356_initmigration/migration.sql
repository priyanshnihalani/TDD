-- CreateEnum
CREATE TYPE "Status" AS ENUM ('NOT_STARTED', 'PROGRESSING', 'SUCCEEDED', 'FAILED', 'RETRYING');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('EMAIL', 'SMS', 'PUSH');

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "status" "Status" NOT NULL DEFAULT 'NOT_STARTED',
    "title" TEXT NOT NULL,
    "content" TEXT,
    "idempotency" TEXT NOT NULL,
    "maxAttempt" INTEGER NOT NULL DEFAULT 3,
    "retryTimeout" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "channel" "Channel" NOT NULL DEFAULT 'EMAIL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "currentAttempt" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Notification_idempotency_key" ON "Notification"("idempotency");

-- CreateIndex
CREATE INDEX "Notification_status_nextRetryAt_idx" ON "Notification"("status", "nextRetryAt");
