import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { requireRoles } from "../../middleware/rbac";


export const techRouter = Router();

techRouter.get(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR", "TECH"),
  async (_req, res) => {
    const tenantId = res.locals.tenantId as string;
    const rows = await prisma.technician.findMany({
      where: { tenantId, active: true },
      orderBy: { name: "asc" },
    });
    res.json(rows);
  }
);