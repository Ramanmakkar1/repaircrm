-- Parts suppliers (lib/suppliers): a vendor plugged into a supplier driver,
-- the supplier catalogue lines it last described, and when/how a purchase
-- order went to the supplier. Additive only: new tables and nullable columns.
-- AlterTable
ALTER TABLE "PurchaseOrder" ADD COLUMN     "sentAt" TIMESTAMP(3),
ADD COLUMN     "sentVia" TEXT,
ADD COLUMN     "supplierOrderRef" TEXT;

-- AlterTable
ALTER TABLE "PurchaseOrderLine" ADD COLUMN     "supplierSku" TEXT;

-- CreateTable
CREATE TABLE "SupplierConnection" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "driver" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'connected',
    "credentials" TEXT,
    "settings" JSONB,
    "lastSyncAt" TIMESTAMP(3),
    "lastError" TEXT,
    "partCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierPart" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "supplierSku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "category" TEXT,
    "priceCents" INTEGER,
    "stockQty" INTEGER,
    "inStock" BOOLEAN,
    "upc" TEXT,
    "url" TEXT,
    "imageUrl" TEXT,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierPart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SupplierConnection_vendorId_key" ON "SupplierConnection"("vendorId");

-- CreateIndex
CREATE INDEX "SupplierConnection_shopId_status_idx" ON "SupplierConnection"("shopId", "status");

-- CreateIndex
CREATE INDEX "SupplierPart_shopId_name_idx" ON "SupplierPart"("shopId", "name");

-- CreateIndex
CREATE INDEX "SupplierPart_shopId_supplierSku_idx" ON "SupplierPart"("shopId", "supplierSku");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPart_connectionId_supplierSku_key" ON "SupplierPart"("connectionId", "supplierSku");

-- AddForeignKey
ALTER TABLE "SupplierConnection" ADD CONSTRAINT "SupplierConnection_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierConnection" ADD CONSTRAINT "SupplierConnection_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPart" ADD CONSTRAINT "SupplierPart_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPart" ADD CONSTRAINT "SupplierPart_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SupplierConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

