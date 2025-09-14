import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { requireRoles } from "../../middleware/rbac";

export const bayRouter = Router();

bayRouter.get(
  "/",
  requireRoles("OWNER", "MANAGER", "ADVISOR", "TECH"),
  async (_req, res) => {
    const tenantId = res.locals.tenantId as string;
    const rows = await prisma.bay.findMany({
      where: { tenantId },
      orderBy: { name: "asc" },
    });
    res.json(rows);
  }
);
