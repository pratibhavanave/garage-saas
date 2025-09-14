// server/src/modules/invoices/invoice.router.ts
import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listInvoices,
  getInvoice,
  createInvoiceFromWorkOrder,
  listPayments,
  addPayment,
} from "./invoice.controller";

export const invoiceRouter = Router();

// View invoices: many roles
invoiceRouter.get("/", requireRoles("OWNER","MANAGER","ADVISOR","CASHIER","ACCOUNTANT","READONLY"), listInvoices);
invoiceRouter.get("/:id", requireRoles("OWNER","MANAGER","ADVISOR","CASHIER","ACCOUNTANT","READONLY"), getInvoice);

// Create from WO: front desk/management
invoiceRouter.post("/", requireRoles("OWNER","MANAGER","ADVISOR"), createInvoiceFromWorkOrder);

// Payments
invoiceRouter.get("/:id/payments", requireRoles("OWNER","MANAGER","CASHIER","ACCOUNTANT"), listPayments);
invoiceRouter.post("/:id/payments", requireRoles("OWNER","MANAGER","CASHIER","ACCOUNTANT"), addPayment);
