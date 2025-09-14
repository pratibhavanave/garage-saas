import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import { getSettings, updateSettings } from "./settings.controller";

export const settingsRouter = Router();

// everyone signed-in can read settings (for display)
settingsRouter.get("/", requireRoles(
  "OWNER","MANAGER","ADVISOR","TECH","PARTS","CASHIER","ACCOUNTANT","READONLY"
), getSettings);

// only owners/managers can change them
settingsRouter.patch("/", requireRoles("OWNER","MANAGER"), updateSettings);
