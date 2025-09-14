-- AlterTable
ALTER TABLE "public"."EstimateItem" ADD COLUMN     "partId" TEXT;

-- AlterTable
ALTER TABLE "public"."InvoiceItem" ADD COLUMN     "partId" TEXT;

-- AlterTable
ALTER TABLE "public"."WorkItem" ADD COLUMN     "partId" TEXT;

-- CreateTable
CREATE TABLE "public"."Part" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "stockQty" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Part_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Part_sku_key" ON "public"."Part"("sku");

-- CreateIndex
CREATE INDEX "Part_tenantId_idx" ON "public"."Part"("tenantId");

-- CreateIndex
CREATE INDEX "Part_sku_idx" ON "public"."Part"("sku");

-- AddForeignKey
ALTER TABLE "public"."Part" ADD CONSTRAINT "Part_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EstimateItem" ADD CONSTRAINT "EstimateItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkItem" ADD CONSTRAINT "WorkItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InvoiceItem" ADD CONSTRAINT "InvoiceItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;
