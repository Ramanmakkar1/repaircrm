-- USB phone diagnostics: shop-counter PCs paired to a staff login, and the
-- health reports they upload (lib/diagnostics, app/api/desktop).
-- CreateTable
CREATE TABLE "DesktopDevice" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pairCodeHash" TEXT,
    "pairExpiresAt" TIMESTAMP(3),
    "tokenHash" TEXT,
    "tokenPrefix" TEXT,
    "pairedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "appVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DesktopDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceDiagnostic" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "ticketId" TEXT,
    "customerId" TEXT,
    "createdById" TEXT,
    "desktopDeviceId" TEXT,
    "platform" TEXT NOT NULL,
    "make" TEXT,
    "model" TEXT,
    "modelCode" TEXT,
    "osVersion" TEXT,
    "serial" TEXT,
    "imei" TEXT,
    "batteryHealthPct" INTEGER,
    "readings" JSONB NOT NULL,
    "checks" JSONB NOT NULL,
    "staffChecks" JSONB,
    "passCount" INTEGER NOT NULL DEFAULT 0,
    "warnCount" INTEGER NOT NULL DEFAULT 0,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "unknownCount" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "appVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceDiagnostic_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DesktopDevice_pairCodeHash_key" ON "DesktopDevice"("pairCodeHash");

-- CreateIndex
CREATE UNIQUE INDEX "DesktopDevice_tokenHash_key" ON "DesktopDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "DesktopDevice_shopId_userId_idx" ON "DesktopDevice"("shopId", "userId");

-- CreateIndex
CREATE INDEX "DeviceDiagnostic_shopId_createdAt_idx" ON "DeviceDiagnostic"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "DeviceDiagnostic_shopId_ticketId_idx" ON "DeviceDiagnostic"("shopId", "ticketId");

-- CreateIndex
CREATE INDEX "DeviceDiagnostic_shopId_customerId_idx" ON "DeviceDiagnostic"("shopId", "customerId");

-- AddForeignKey
ALTER TABLE "DesktopDevice" ADD CONSTRAINT "DesktopDevice_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DesktopDevice" ADD CONSTRAINT "DesktopDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceDiagnostic" ADD CONSTRAINT "DeviceDiagnostic_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceDiagnostic" ADD CONSTRAINT "DeviceDiagnostic_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceDiagnostic" ADD CONSTRAINT "DeviceDiagnostic_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceDiagnostic" ADD CONSTRAINT "DeviceDiagnostic_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceDiagnostic" ADD CONSTRAINT "DeviceDiagnostic_desktopDeviceId_fkey" FOREIGN KEY ("desktopDeviceId") REFERENCES "DesktopDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

