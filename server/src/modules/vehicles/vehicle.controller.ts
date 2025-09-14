import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreateSchema = z.object({
  customerId: z.string().min(1),
  make: z.string().optional(),
  model: z.string().optional(),
  year: z.number().int().min(1900).max(2100).optional(),
  plate: z.string().optional(),
  vin: z.string().optional(),
  odometer: z.number().int().min(0).optional(),
});

const UpdateSchema = CreateSchema.partial();

export async function listVehicles(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const customerId = (req.query.customerId as string) || undefined;
  const q = (req.query.q as string | undefined)?.trim();

  const rows = await prisma.vehicle.findMany({
    where: {
      tenantId,
      ...(customerId ? { customerId } : {}),
      ...(q
        ? {
            OR: [
              { make: { contains: q, mode: "insensitive" } },
              { model: { contains: q, mode: "insensitive" } },
              { plate: { contains: q, mode: "insensitive" } },
              { vin: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(rows);
}

export async function createVehicle(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  // Optional: prevent duplicate VIN within tenant
  if (parsed.data.vin) {
    const exists = await prisma.vehicle.findFirst({
      where: { tenantId, vin: parsed.data.vin },
      select: { id: true },
    });
    if (exists) return res.status(409).json({ error: "A vehicle with this VIN already exists" });
  }

  const created = await prisma.vehicle.create({
    data: { tenantId, ...parsed.data },
  });

  res.status(201).json(created);
}

export async function updateVehicle(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await prisma.vehicle.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Vehicle not found" });

  if (parsed.data.vin) {
    const dup = await prisma.vehicle.findFirst({
      where: { tenantId, vin: parsed.data.vin, NOT: { id } },
      select: { id: true },
    });
    if (dup) return res.status(409).json({ error: "Another vehicle with this VIN exists" });
  }

  const updated = await prisma.vehicle.update({
    where: { id },
    data: parsed.data,
  });

  res.json(updated);
}

export async function deleteVehicle(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const existing = await prisma.vehicle.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Vehicle not found" });

  await prisma.vehicle.delete({ where: { id } });
  res.json({ ok: true });
}
