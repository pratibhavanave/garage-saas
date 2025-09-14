import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import { addPayment, listPayments } from "./payment.controller";

export const paymentRouter = Router();

// Record a payment for invoice
paymentRouter.post(
  "/:id/payments",
  requireRoles("OWNER","MANAGER","ADVISOR","CASHIER","ACCOUNTANT"),
  addPayment
);

// List payments for invoice (optional)
paymentRouter.get(
  "/:id/payments",
  requireRoles("OWNER","MANAGER","ADVISOR","TECH","CASHIER","ACCOUNTANT","READONLY"),
  listPayments
);
