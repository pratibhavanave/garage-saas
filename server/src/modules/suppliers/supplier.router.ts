import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import { listSuppliers, createSupplier, updateSupplier } from "./supplier.controller";

export const supplierRouter = Router();

supplierRouter.get(
  "/",
  requireRoles("OWNER","MANAGER","PARTS","ADVISOR","TECH","CASHIER","ACCOUNTANT","READONLY"),
  listSuppliers
);
supplierRouter.post("/", requireRoles("OWNER","MANAGER","PARTS"), createSupplier);
supplierRouter.patch("/:id", requireRoles("OWNER","MANAGER","PARTS"), updateSupplier);
