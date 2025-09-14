import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listEstimates,
  createEstimate,
  getEstimate,
  addEstimateItem,
  updateEstimateItem,
  deleteEstimateItem,
  convertToWO,
} from "./estimate.controller";

export const estimateRouter = Router();

// Lists & create
estimateRouter.get("/",  requireRoles("OWNER","MANAGER","ADVISOR","TECH","READONLY"), listEstimates);
estimateRouter.post("/", requireRoles("OWNER","MANAGER","ADVISOR"),               createEstimate);

// Detail
estimateRouter.get("/:id", requireRoles("OWNER","MANAGER","ADVISOR","TECH","READONLY"), getEstimate);

// Items
estimateRouter.post("/:id/items",            requireRoles("OWNER","MANAGER","ADVISOR"), addEstimateItem);
estimateRouter.patch("/:id/items/:itemId",  requireRoles("OWNER","MANAGER","ADVISOR"), updateEstimateItem);
estimateRouter.delete("/:id/items/:itemId", requireRoles("OWNER","MANAGER","ADVISOR"), deleteEstimateItem);

// Convert → Work Order
estimateRouter.post("/:id/convert",          requireRoles("OWNER","MANAGER","ADVISOR"), convertToWO);
