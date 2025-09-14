// server/src/modules/parts/part.controller.ts
import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreateSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  price: z.number().nonnegative().max(1_000_000),
  stockQty: z.number().int().min(0).default(0),
});

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  price: z.number().nonnegative().max(1_000_000).optional(),
  stockQty: z.number().int().min(0).optional(),
});

export async function listParts(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const q = (req.query.q as string | undefined)?.trim();

  const rows = await prisma.part.findMany({
    where: {
      tenantId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ name: "asc" }],
  });
  res.json(rows);
}

export async function createPart(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { sku, name, price, stockQty } = parsed.data;

  const exists = await prisma.part.findFirst({ where: { tenantId, sku } });
  if (exists) return res.status(409).json({ error: "SKU already exists" });

  const created = await prisma.part.create({
    data: { tenantId, sku, name, price, stockQty },
  });
  res.status(201).json(created);
}

export async function updatePart(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const part = await prisma.part.findFirst({ where: { id, tenantId } });
  if (!part) return res.status(404).json({ error: "Part not found" });

  const updated = await prisma.part.update({
    where: { id },
    data: parsed.data,
  });
  res.json(updated);
}
