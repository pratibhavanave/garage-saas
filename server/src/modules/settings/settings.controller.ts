import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const UpdateSchema = z.object({
  taxRate: z.number().min(0).max(100).optional(),
  currency: z.string().min(3).max(10).optional(),
});

export async function getSettings(_req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const t = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { taxRate: true, currency: true, name: true, slug: true, id: true },
  });
  res.json(t);
}

export async function updateSettings(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { taxRate, currency } = parsed.data;

  const updated = await prisma.tenant.update({
    where: { id: tenantId },
    data: {
      ...(typeof taxRate === "number" ? { taxRate } : {}),
      ...(currency ? { currency } : {}),
    },
    select: { taxRate: true, currency: true, name: true, slug: true, id: true },
  });

  res.json(updated);
}
