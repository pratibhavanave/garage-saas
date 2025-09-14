import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from "./vehicle.controller";

export const vehiclesRouter = Router();

// Read access for most roles
vehiclesRouter.get(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR", "TECH", "PARTS", "CASHIER", "ACCOUNTANT", "READONLY"),
  listVehicles
);

// Create/Update: front desk & managers
vehiclesRouter.post("/", requireRoles("OWNER", "MANAGER", "ADVISOR"), createVehicle);
vehiclesRouter.patch("/:id", requireRoles("OWNER", "MANAGER", "ADVISOR"), updateVehicle);

// Delete: managers/owner
vehiclesRouter.delete("/:id", requireRoles("OWNER", "MANAGER"), deleteVehicle);
