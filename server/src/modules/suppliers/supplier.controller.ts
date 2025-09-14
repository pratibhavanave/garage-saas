import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  active: z.boolean().optional(),
});

const UpdateSchema = CreateSchema.partial();

export async function listSuppliers(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const q = (req.query.q as string | undefined)?.trim();

  const rows = await prisma.supplier.findMany({
    where: {
      tenantId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
  });

  res.json(rows);
}

export async function createSupplier(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const created = await prisma.supplier.create({
    data: { tenantId, ...parsed.data },
  });
  res.status(201).json(created);
}

export async function updateSupplier(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;
  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await prisma.supplier.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Supplier not found" });

  const updated = await prisma.supplier.update({
    where: { id },
    data: parsed.data,
  });
  res.json(updated);
}
