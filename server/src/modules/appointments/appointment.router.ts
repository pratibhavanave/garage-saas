import { Router } from "express";
import { requireRoles } from "../../middleware/rbac";
import {
  listAppointments,
  createAppointment,
  updateAppointment,
  deleteAppointment,
} from "./appointment.controller";

export const appointmentRouter = Router();

// Read for shop staff; write for front-desk/management
appointmentRouter.get(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR", "TECH"),
  listAppointments
);
appointmentRouter.post(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR"),
  createAppointment
);
appointmentRouter.patch(
  "/:id",
  requireRoles("OWNER", "MANAGER", "ADVISOR"),
  updateAppointment
);
appointmentRouter.delete(
  "/:id",
  requireRoles("OWNER", "MANAGER", "ADVISOR"),
  deleteAppointment
);
