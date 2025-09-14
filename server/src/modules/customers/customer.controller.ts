// server/src/modules/customers/customer.controller.ts
import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreateSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});

const UpdateSchema = CreateSchema.partial();

export async function listCustomers(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const q = (req.query.q as string | undefined)?.trim();

  const rows = await prisma.customer.findMany({
    where: {
      tenantId,
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: "insensitive" } },
              { lastName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(rows);
}

export async function createCustomer(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const created = await prisma.customer.create({
    data: { tenantId, ...parsed.data },
  });

  res.status(201).json(created);
}

export async function updateCustomer(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await prisma.customer.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Customer not found" });

  const updated = await prisma.customer.update({
    where: { id },
    data: parsed.data,
  });

  res.json(updated);
}

export async function deleteCustomer(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const existing = await prisma.customer.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Customer not found" });

  await prisma.customer.delete({ where: { id } });
  res.json({ ok: true });
}
