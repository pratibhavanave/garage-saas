-- AlterTable
ALTER TABLE "public"."Tenant" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'INR',
ADD COLUMN     "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0;
