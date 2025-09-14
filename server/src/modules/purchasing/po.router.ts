import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import { listPOs, createPO, addPOItem, updatePO, receivePO } from "./po.controller";

export const poRouter = Router();

// View POs: many roles
poRouter.get(
  "/",
  requireRoles("OWNER","MANAGER","PARTS","ADVISOR","CASHIER","ACCOUNTANT","READONLY"),
  listPOs
);

// Create/modify/receive: parts & management
poRouter.post("/", requireRoles("OWNER","MANAGER","PARTS"), createPO);
poRouter.post("/:id/items", requireRoles("OWNER","MANAGER","PARTS"), addPOItem);
poRouter.patch("/:id", requireRoles("OWNER","MANAGER","PARTS"), updatePO);
poRouter.post("/:id/receive", requireRoles("OWNER","MANAGER","PARTS"), receivePO);
