import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listWorkOrders,
  createWorkOrder,
  getWorkOrder,
  addWOItem,
  updateWOItem,
  deleteWOItem,
  setWOStatus,
} from "./wo.controller"; // <-- IMPORTANT: points to wo.controller

export const woRouter = Router();

// List & create
woRouter.get("/", requireRoles("OWNER","MANAGER","ADVISOR","TECH","READONLY"), listWorkOrders);
woRouter.post("/", requireRoles("OWNER","MANAGER","ADVISOR"), createWorkOrder);

// Detail
woRouter.get("/:id", requireRoles("OWNER","MANAGER","ADVISOR","TECH","READONLY"), getWorkOrder);

// Items
woRouter.post("/:id/items", requireRoles("OWNER","MANAGER","ADVISOR"), addWOItem);
woRouter.patch("/:id/items/:itemId", requireRoles("OWNER","MANAGER","ADVISOR"), updateWOItem);
woRouter.delete("/:id/items/:itemId", requireRoles("OWNER","MANAGER","ADVISOR"), deleteWOItem);

// Status
woRouter.post("/:id/status", requireRoles("OWNER","MANAGER","ADVISOR"), setWOStatus);
