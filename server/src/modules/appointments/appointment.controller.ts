import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreateSchema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  type: z.string().min(1),
  notes: z.string().optional(),
  technicianId: z.string().optional(),
  bayId: z.string().optional(),
});

const UpdateSchema = z.object({
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  status: z.enum(["SCHEDULED", "IN_BAY", "DONE", "CANCELLED"]).optional(),
  notes: z.string().optional(),
  technicianId: z.string().optional(),
  bayId: z.string().optional(),
});

export async function listAppointments(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const from = (req.query.from as string) || undefined;
  const to = (req.query.to as string) || undefined;

  const where: any = { tenantId };
  if (from && to) where.startsAt = { gte: new Date(from), lt: new Date(to) };

  const rows = await prisma.appointment.findMany({
    where,
    orderBy: { startsAt: "asc" },
    include: { customer: true, vehicle: true, technician: true, bay: true },
  });

  res.json(rows);
}

export async function createAppointment(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { customerId, vehicleId, startsAt, endsAt, type, notes, technicianId, bayId } = parsed.data;

  const created = await prisma.appointment.create({
    data: {
      tenantId,
      customerId,
      vehicleId,
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
      type,
      notes: notes || null,
      technicianId: technicianId || null,
      bayId: bayId || null,
      status: "SCHEDULED",
    },
    include: { customer: true, vehicle: true, technician: true, bay: true },
  });

  res.status(201).json(created);
}

export async function updateAppointment(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await prisma.appointment.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Appointment not found" });

  const updated = await prisma.appointment.update({
    where: { id },
    data: {
      ...parsed.data,
      ...(parsed.data.startsAt ? { startsAt: new Date(parsed.data.startsAt) } : {}),
      ...(parsed.data.endsAt ? { endsAt: new Date(parsed.data.endsAt) } : {}),
    },
    include: { customer: true, vehicle: true, technician: true, bay: true },
  });

  res.json(updated);
}

export async function deleteAppointment(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const existing = await prisma.appointment.findFirst({ where: { id, tenantId } });
  if (!existing) return res.status(404).json({ error: "Appointment not found" });

  await prisma.appointment.delete({ where: { id } });
  res.json({ ok: true });
}
