/*
  Warnings:

  - You are about to drop the column `advisorId` on the `Appointment` table. All the data in the column will be lost.
  - The `status` column on the `Appointment` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `type` to the `Appointment` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."Appointment" DROP CONSTRAINT "Appointment_advisorId_fkey";

-- DropIndex
DROP INDEX "public"."Appointment_advisorId_idx";

-- DropIndex
DROP INDEX "public"."Appointment_tenantId_idx";

-- AlterTable
ALTER TABLE "public"."Appointment" DROP COLUMN "advisorId",
ADD COLUMN     "bayId" TEXT,
ADD COLUMN     "technicianId" TEXT,
ADD COLUMN     "type" TEXT NOT NULL,
DROP COLUMN "status",
ADD COLUMN     "status" "public"."ApptStatus" NOT NULL DEFAULT 'SCHEDULED';

-- DropEnum
DROP TYPE "public"."AppointmentStatus";

-- CreateTable
CREATE TABLE "public"."Technician" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Technician_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Bay" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Technician_tenantId_idx" ON "public"."Technician"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Bay_tenantId_name_key" ON "public"."Bay"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Appointment_tenantId_startsAt_idx" ON "public"."Appointment"("tenantId", "startsAt");

-- CreateIndex
CREATE INDEX "Appointment_tenantId_technicianId_idx" ON "public"."Appointment"("tenantId", "technicianId");

-- CreateIndex
CREATE INDEX "Appointment_tenantId_bayId_idx" ON "public"."Appointment"("tenantId", "bayId");

-- AddForeignKey
ALTER TABLE "public"."Technician" ADD CONSTRAINT "Technician_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Bay" ADD CONSTRAINT "Bay_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Appointment" ADD CONSTRAINT "Appointment_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "public"."Technician"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Appointment" ADD CONSTRAINT "Appointment_bayId_fkey" FOREIGN KEY ("bayId") REFERENCES "public"."Bay"("id") ON DELETE SET NULL ON UPDATE CASCADE;
