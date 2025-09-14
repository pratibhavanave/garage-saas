import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

/* ========= Schemas ========= */
const WOCreateSchema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  estimateId: z.string().optional().nullable(),
});

const WOItemCreateSchema = z.object({
  kind: z.enum(["LABOR", "PART"]),
  description: z.string().min(1),
  qty: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  partId: z.string().optional().nullable(),
});

const WOItemUpdateSchema = z.object({
  kind: z.enum(["LABOR", "PART"]).optional(),
  description: z.string().min(1).optional(),
  qty: z.number().int().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
  partId: z.string().optional().nullable(),
});

const WOStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "READY", "CLOSED", "CANCELLED"]),
});

/* ========= Helpers ========= */
async function recalcTotals(workOrderId: string, tenantId: string) {
  const items = await prisma.workOrderItem.findMany({ where: { workOrderId } });
  const subtotal = items.reduce((sum, it) => sum + Number(it.total), 0);

  const settings = await prisma.setting.findUnique({ where: { tenantId } });
  const taxRate = Number(settings?.taxRate ?? 0); // percent
  const tax = Number(((subtotal * taxRate) / 100).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  await prisma.workOrder.update({
    where: { id: workOrderId, tenantId },
    data: { subtotal, tax, total },
  });
}

/* ========= Base list/create ========= */

// GET /api/workorders
export async function listWorkOrders(_req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const rows = await prisma.workOrder.findMany({
    where: { tenantId },
    include: { customer: true, vehicle: true, estimate: true, invoice: true },
    orderBy: { createdAt: "desc" },
  });
  res.json(rows);
}

// POST /api/workorders
export async function createWorkOrder(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = WOCreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { customerId, vehicleId, estimateId } = parsed.data;

  const [customer, vehicle] = await Promise.all([
    prisma.customer.findFirst({ where: { id: customerId, tenantId } }),
    prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId } }),
  ]);
  if (!customer) return res.status(400).json({ error: "Invalid customerId" });
  if (!vehicle) return res.status(400).json({ error: "Invalid vehicleId" });

  const wo = await prisma.workOrder.create({
    data: {
      tenantId,
      customerId,
      vehicleId,
      estimateId: estimateId || null,
      status: "OPEN",
      subtotal: 0,
      tax: 0,
      total: 0,
    },
    include: { customer: true, vehicle: true, estimate: true },
  });

  res.status(201).json(wo);
}

/* ========= Detail & items ========= */

// GET /api/workorders/:id
export async function getWorkOrder(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const row = await prisma.workOrder.findFirst({
    where: { id, tenantId },
    include: {
      customer: true,
      vehicle: true,
      estimate: true,
      items: { include: { part: true } },
      invoice: true,
    },
  });
  if (!row) return res.status(404).json({ error: "Work order not found" });
  res.json(row);
}

// POST /api/workorders/:id/items
export async function addWOItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const workOrderId = req.params.id;

  const wo = await prisma.workOrder.findFirst({ where: { id: workOrderId, tenantId } });
  if (!wo) return res.status(404).json({ error: "Work order not found" });

  const parsed = WOItemCreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { kind, description, qty, unitPrice, partId } = parsed.data;
  const total = qty * unitPrice;

  const item = await prisma.workOrderItem.create({
    data: {
      workOrderId,
      kind,
      description,
      qty,
      unitPrice,
      total,
      partId: partId || null,
    },
  });

  await recalcTotals(workOrderId, tenantId);

  res.status(201).json(item);
}

// PATCH /api/workorders/:id/items/:itemId
export async function updateWOItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const workOrderId = req.params.id;
  const itemId = req.params.itemId;

  const wo = await prisma.workOrder.findFirst({ where: { id: workOrderId, tenantId } });
  if (!wo) return res.status(404).json({ error: "Work order not found" });

  const parsed = WOItemUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const current = await prisma.workOrderItem.findUnique({ where: { id: itemId } });
  if (!current || current.workOrderId !== workOrderId) {
    return res.status(404).json({ error: "Item not found" });
  }

  const nextQty = parsed.data.qty ?? current.qty;
  const nextUnit = parsed.data.unitPrice ?? Number(current.unitPrice);
  const nextTotal = nextQty * nextUnit;

  const updated = await prisma.workOrderItem.update({
    where: { id: itemId },
    data: {
      kind: parsed.data.kind ?? current.kind,
      description: parsed.data.description ?? current.description,
      qty: nextQty,
      unitPrice: nextUnit,
      total: nextTotal,
      partId:
        parsed.data.partId !== undefined ? parsed.data.partId || null : current.partId,
    },
  });

  await recalcTotals(workOrderId, tenantId);

  res.json(updated);
}

// DELETE /api/workorders/:id/items/:itemId
export async function deleteWOItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const workOrderId = req.params.id;
  const itemId = req.params.itemId;

  const wo = await prisma.workOrder.findFirst({ where: { id: workOrderId, tenantId } });
  if (!wo) return res.status(404).json({ error: "Work order not found" });

  const current = await prisma.workOrderItem.findUnique({ where: { id: itemId } });
  if (!current || current.workOrderId !== workOrderId) {
    return res.status(404).json({ error: "Item not found" });
  }

  await prisma.workOrderItem.delete({ where: { id: itemId } });
  await recalcTotals(workOrderId, tenantId);

  res.status(204).end();
}

// POST /api/workorders/:id/status
export async function setWOStatus(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;
  const parsed = WOStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const row = await prisma.workOrder.findFirst({ where: { id, tenantId } });
  if (!row) return res.status(404).json({ error: "Work order not found" });

  const updated = await prisma.workOrder.update({
    where: { id },
    data: { status: parsed.data.status },
  });

  res.json(updated);
}
