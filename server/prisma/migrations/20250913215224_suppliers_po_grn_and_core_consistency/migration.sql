/*
  Warnings:

  - The values [DECLINED] on the enum `EstimateStatus` will be removed. If these variants are still used in the database, this will fail.
  - The values [ISSUED] on the enum `InvoiceStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `notes` on the `Estimate` table. All the data in the column will be lost.
  - You are about to drop the column `subtotal` on the `Estimate` table. All the data in the column will be lost.
  - You are about to drop the column `tax` on the `Estimate` table. All the data in the column will be lost.
  - You are about to drop the column `kind` on the `EstimateItem` table. All the data in the column will be lost.
  - You are about to drop the column `partId` on the `EstimateItem` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `Invoice` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `Payment` table. All the data in the column will be lost.
  - You are about to drop the column `currency` on the `Tenant` table. All the data in the column will be lost.
  - You are about to drop the column `taxRate` on the `Tenant` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `WorkOrder` table. All the data in the column will be lost.
  - You are about to drop the `InvoiceItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `WorkItem` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[tenantId,name]` on the table `Bay` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tenantId,sku]` on the table `Part` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tenantId,email]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Made the column `endsAt` on table `Appointment` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "public"."ItemKind" AS ENUM ('LABOR', 'PART');

-- CreateEnum
CREATE TYPE "public"."POStatus" AS ENUM ('DRAFT', 'APPROVED', 'PARTIAL', 'RECEIVED', 'CANCELLED');

-- AlterEnum
BEGIN;
CREATE TYPE "public"."EstimateStatus_new" AS ENUM ('DRAFT', 'SENT', 'APPROVED', 'REJECTED');
ALTER TABLE "public"."Estimate" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Estimate" ALTER COLUMN "status" TYPE "public"."EstimateStatus_new" USING ("status"::text::"public"."EstimateStatus_new");
ALTER TYPE "public"."EstimateStatus" RENAME TO "EstimateStatus_old";
ALTER TYPE "public"."EstimateStatus_new" RENAME TO "EstimateStatus";
DROP TYPE "public"."EstimateStatus_old";
ALTER TABLE "public"."Estimate" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "public"."InvoiceStatus_new" AS ENUM ('DRAFT', 'SENT', 'PARTIAL', 'PAID', 'VOID');
ALTER TABLE "public"."Invoice" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Invoice" ALTER COLUMN "status" TYPE "public"."InvoiceStatus_new" USING ("status"::text::"public"."InvoiceStatus_new");
ALTER TYPE "public"."InvoiceStatus" RENAME TO "InvoiceStatus_old";
ALTER TYPE "public"."InvoiceStatus_new" RENAME TO "InvoiceStatus";
DROP TYPE "public"."InvoiceStatus_old";
ALTER TABLE "public"."Invoice" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

-- DropForeignKey
ALTER TABLE "public"."Appointment" DROP CONSTRAINT "Appointment_customerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Appointment" DROP CONSTRAINT "Appointment_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Appointment" DROP CONSTRAINT "Appointment_vehicleId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Bay" DROP CONSTRAINT "Bay_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Customer" DROP CONSTRAINT "Customer_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Estimate" DROP CONSTRAINT "Estimate_customerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Estimate" DROP CONSTRAINT "Estimate_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Estimate" DROP CONSTRAINT "Estimate_vehicleId_fkey";

-- DropForeignKey
ALTER TABLE "public"."EstimateItem" DROP CONSTRAINT "EstimateItem_estimateId_fkey";

-- DropForeignKey
ALTER TABLE "public"."EstimateItem" DROP CONSTRAINT "EstimateItem_partId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Invoice" DROP CONSTRAINT "Invoice_customerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Invoice" DROP CONSTRAINT "Invoice_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Invoice" DROP CONSTRAINT "Invoice_vehicleId_fkey";

-- DropForeignKey
ALTER TABLE "public"."InvoiceItem" DROP CONSTRAINT "InvoiceItem_invoiceId_fkey";

-- DropForeignKey
ALTER TABLE "public"."InvoiceItem" DROP CONSTRAINT "InvoiceItem_partId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Part" DROP CONSTRAINT "Part_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Payment" DROP CONSTRAINT "Payment_invoiceId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Payment" DROP CONSTRAINT "Payment_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Technician" DROP CONSTRAINT "Technician_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."User" DROP CONSTRAINT "User_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Vehicle" DROP CONSTRAINT "Vehicle_customerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Vehicle" DROP CONSTRAINT "Vehicle_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."WorkItem" DROP CONSTRAINT "WorkItem_partId_fkey";

-- DropForeignKey
ALTER TABLE "public"."WorkItem" DROP CONSTRAINT "WorkItem_workOrderId_fkey";

-- DropForeignKey
ALTER TABLE "public"."WorkOrder" DROP CONSTRAINT "WorkOrder_customerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."WorkOrder" DROP CONSTRAINT "WorkOrder_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."WorkOrder" DROP CONSTRAINT "WorkOrder_vehicleId_fkey";

-- DropIndex
DROP INDEX "public"."Appointment_tenantId_bayId_idx";

-- DropIndex
DROP INDEX "public"."Appointment_tenantId_technicianId_idx";

-- DropIndex
DROP INDEX "public"."Bay_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Customer_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Estimate_customerId_idx";

-- DropIndex
DROP INDEX "public"."Estimate_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Estimate_vehicleId_idx";

-- DropIndex
DROP INDEX "public"."Invoice_customerId_idx";

-- DropIndex
DROP INDEX "public"."Invoice_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Invoice_vehicleId_idx";

-- DropIndex
DROP INDEX "public"."Part_sku_idx";

-- DropIndex
DROP INDEX "public"."Part_sku_key";

-- DropIndex
DROP INDEX "public"."Part_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Payment_invoiceId_idx";

-- DropIndex
DROP INDEX "public"."Payment_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Technician_tenantId_idx";

-- DropIndex
DROP INDEX "public"."User_email_key";

-- DropIndex
DROP INDEX "public"."User_tenantId_idx";

-- DropIndex
DROP INDEX "public"."Vehicle_customerId_idx";

-- DropIndex
DROP INDEX "public"."Vehicle_tenantId_idx";

-- DropIndex
DROP INDEX "public"."WorkOrder_customerId_idx";

-- DropIndex
DROP INDEX "public"."WorkOrder_tenantId_idx";

-- DropIndex
DROP INDEX "public"."WorkOrder_vehicleId_idx";

UPDATE "public"."Appointment"
SET "endsAt" = COALESCE("endsAt", "startsAt" + INTERVAL '60 minutes')
WHERE "endsAt" IS NULL;

-- AlterTable
ALTER TABLE "public"."Appointment" ALTER COLUMN "endsAt" SET NOT NULL;

-- AlterTable
ALTER TABLE "public"."Estimate" DROP COLUMN "notes",
DROP COLUMN "subtotal",
DROP COLUMN "tax";

-- AlterTable
ALTER TABLE "public"."EstimateItem" DROP COLUMN "kind",
DROP COLUMN "partId",
ALTER COLUMN "qty" DROP DEFAULT,
ALTER COLUMN "unitPrice" DROP DEFAULT,
ALTER COLUMN "total" DROP DEFAULT;

-- AlterTable
ALTER TABLE "public"."Invoice" DROP COLUMN "notes";

-- AlterTable
ALTER TABLE "public"."Part" ALTER COLUMN "price" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "public"."Payment" DROP COLUMN "notes";

-- AlterTable
ALTER TABLE "public"."Tenant" DROP COLUMN "currency",
DROP COLUMN "taxRate";

-- AlterTable
ALTER TABLE "public"."Vehicle" ADD COLUMN     "odometer" INTEGER,
ADD COLUMN     "vin" TEXT,
ADD COLUMN     "year" INTEGER;

-- AlterTable
ALTER TABLE "public"."WorkOrder" DROP COLUMN "notes";

-- DropTable
DROP TABLE "public"."InvoiceItem";

-- DropTable
DROP TABLE "public"."WorkItem";

-- CreateTable
CREATE TABLE "public"."WorkOrderItem" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "kind" "public"."ItemKind" NOT NULL,
    "description" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "partId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Supplier" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PurchaseOrder" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "status" "public"."POStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "partId" TEXT,
    "description" TEXT NOT NULL,
    "qtyOrdered" INTEGER NOT NULL,
    "qtyReceived" INTEGER NOT NULL DEFAULT 0,
    "unitCost" DECIMAL(12,2) NOT NULL,
    "totalCost" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Grn" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference" TEXT,

    CONSTRAINT "Grn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."GrnItem" (
    "id" TEXT NOT NULL,
    "grnId" TEXT NOT NULL,
    "poItemId" TEXT NOT NULL,
    "partId" TEXT,
    "qty" INTEGER NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "GrnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Setting" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkOrderItem_workOrderId_idx" ON "public"."WorkOrderItem"("workOrderId");

-- CreateIndex
CREATE INDEX "WorkOrderItem_partId_idx" ON "public"."WorkOrderItem"("partId");

-- CreateIndex
CREATE INDEX "Supplier_tenantId_name_idx" ON "public"."Supplier"("tenantId", "name");

-- CreateIndex
CREATE INDEX "PurchaseOrder_tenantId_supplierId_idx" ON "public"."PurchaseOrder"("tenantId", "supplierId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_tenantId_status_idx" ON "public"."PurchaseOrder"("tenantId", "status");

-- CreateIndex
CREATE INDEX "PurchaseOrderItem_purchaseOrderId_idx" ON "public"."PurchaseOrderItem"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "PurchaseOrderItem_partId_idx" ON "public"."PurchaseOrderItem"("partId");

-- CreateIndex
CREATE INDEX "Grn_tenantId_purchaseOrderId_idx" ON "public"."Grn"("tenantId", "purchaseOrderId");

-- CreateIndex
CREATE INDEX "GrnItem_grnId_idx" ON "public"."GrnItem"("grnId");

-- CreateIndex
CREATE INDEX "GrnItem_poItemId_idx" ON "public"."GrnItem"("poItemId");

-- CreateIndex
CREATE INDEX "GrnItem_partId_idx" ON "public"."GrnItem"("partId");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_tenantId_key" ON "public"."Setting"("tenantId");

-- CreateIndex
CREATE INDEX "Appointment_tenantId_status_idx" ON "public"."Appointment"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Bay_tenantId_name_key" ON "public"."Bay"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Customer_tenantId_firstName_idx" ON "public"."Customer"("tenantId", "firstName");

-- CreateIndex
CREATE INDEX "Customer_tenantId_email_idx" ON "public"."Customer"("tenantId", "email");

-- CreateIndex
CREATE INDEX "Customer_tenantId_phone_idx" ON "public"."Customer"("tenantId", "phone");

-- CreateIndex
CREATE INDEX "Estimate_tenantId_status_idx" ON "public"."Estimate"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Estimate_tenantId_customerId_vehicleId_idx" ON "public"."Estimate"("tenantId", "customerId", "vehicleId");

-- CreateIndex
CREATE INDEX "EstimateItem_estimateId_idx" ON "public"."EstimateItem"("estimateId");

-- CreateIndex
CREATE INDEX "Invoice_tenantId_status_idx" ON "public"."Invoice"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Invoice_tenantId_customerId_vehicleId_idx" ON "public"."Invoice"("tenantId", "customerId", "vehicleId");

-- CreateIndex
CREATE INDEX "Part_tenantId_name_idx" ON "public"."Part"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Part_tenantId_sku_key" ON "public"."Part"("tenantId", "sku");

-- CreateIndex
CREATE INDEX "Payment_tenantId_invoiceId_idx" ON "public"."Payment"("tenantId", "invoiceId");

-- CreateIndex
CREATE INDEX "Payment_tenantId_method_idx" ON "public"."Payment"("tenantId", "method");

-- CreateIndex
CREATE INDEX "Technician_tenantId_name_idx" ON "public"."Technician"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Tenant_slug_idx" ON "public"."Tenant"("slug");

-- CreateIndex
CREATE INDEX "User_tenantId_role_idx" ON "public"."User"("tenantId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "User_tenantId_email_key" ON "public"."User"("tenantId", "email");

-- CreateIndex
CREATE INDEX "Vehicle_tenantId_customerId_idx" ON "public"."Vehicle"("tenantId", "customerId");

-- CreateIndex
CREATE INDEX "Vehicle_tenantId_plate_idx" ON "public"."Vehicle"("tenantId", "plate");

-- CreateIndex
CREATE INDEX "Vehicle_tenantId_vin_idx" ON "public"."Vehicle"("tenantId", "vin");

-- CreateIndex
CREATE INDEX "WorkOrder_tenantId_status_idx" ON "public"."WorkOrder"("tenantId", "status");

-- CreateIndex
CREATE INDEX "WorkOrder_tenantId_customerId_vehicleId_idx" ON "public"."WorkOrder"("tenantId", "customerId", "vehicleId");

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Vehicle" ADD CONSTRAINT "Vehicle_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Vehicle" ADD CONSTRAINT "Vehicle_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Technician" ADD CONSTRAINT "Technician_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Bay" ADD CONSTRAINT "Bay_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Appointment" ADD CONSTRAINT "Appointment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Appointment" ADD CONSTRAINT "Appointment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Appointment" ADD CONSTRAINT "Appointment_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "public"."Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Estimate" ADD CONSTRAINT "Estimate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Estimate" ADD CONSTRAINT "Estimate_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Estimate" ADD CONSTRAINT "Estimate_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "public"."Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EstimateItem" ADD CONSTRAINT "EstimateItem_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "public"."Estimate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkOrder" ADD CONSTRAINT "WorkOrder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkOrder" ADD CONSTRAINT "WorkOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkOrder" ADD CONSTRAINT "WorkOrder_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "public"."Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkOrderItem" ADD CONSTRAINT "WorkOrderItem_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "public"."WorkOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkOrderItem" ADD CONSTRAINT "WorkOrderItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invoice" ADD CONSTRAINT "Invoice_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invoice" ADD CONSTRAINT "Invoice_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "public"."Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Payment" ADD CONSTRAINT "Payment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Part" ADD CONSTRAINT "Part_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Supplier" ADD CONSTRAINT "Supplier_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "public"."Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "public"."PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Grn" ADD CONSTRAINT "Grn_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Grn" ADD CONSTRAINT "Grn_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "public"."PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GrnItem" ADD CONSTRAINT "GrnItem_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "public"."Grn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GrnItem" ADD CONSTRAINT "GrnItem_poItemId_fkey" FOREIGN KEY ("poItemId") REFERENCES "public"."PurchaseOrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GrnItem" ADD CONSTRAINT "GrnItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "public"."Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Setting" ADD CONSTRAINT "Setting_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
