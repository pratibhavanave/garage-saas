// server/src/modules/customers/customer.router.ts
import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "./customer.controller";

export const customersRouter = Router();

// Read: most roles can view customer list
customersRouter.get(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR", "TECH", "PARTS", "CASHIER", "ACCOUNTANT", "READONLY"),
  listCustomers
);

// Create/update/delete: restricted
customersRouter.post("/", requireRoles("OWNER", "MANAGER", "ADVISOR"), createCustomer);
customersRouter.patch("/:id", requireRoles("OWNER", "MANAGER", "ADVISOR"), updateCustomer);
customersRouter.delete("/:id", requireRoles("OWNER", "MANAGER"), deleteCustomer);
