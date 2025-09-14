// server/src/modules/parts/part.router.ts
import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import { listParts, createPart, updatePart } from "./part.controller";

export const partRouter = Router();

// Everyone can view/search
partRouter.get(
  "/",
  requireRoles("OWNER","MANAGER","ADVISOR","TECH","PARTS","CASHIER","ACCOUNTANT","READONLY"),
  listParts
);

// Create/update restricted
partRouter.post("/", requireRoles("OWNER","MANAGER","PARTS"), createPart);
partRouter.patch("/:id", requireRoles("OWNER","MANAGER","PARTS"), updatePart);
