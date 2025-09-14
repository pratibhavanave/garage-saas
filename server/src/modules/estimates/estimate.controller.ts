import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

/* ========= Schemas ========= */
const EstimateCreateSchema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
});

const EstimateItemCreateSchema = z.object({
  description: z.string().min(1),
  qty: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
});

const EstimateItemUpdateSchema = z.object({
  description: z.string().min(1).optional(),
  qty: z.number().int().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
});

/* ========= Helpers ========= */
async function recalcEstimateTotal(estimateId: string, tenantId: string) {
  const items = await prisma.estimateItem.findMany({ where: { estimateId } });
  const total = items.reduce((sum, it) => sum + Number(it.total), 0);
  await prisma.estimate.update({
    where: { id: estimateId, tenantId },
    data: { total },
  });
}

/* ========= Handlers ========= */

// GET /api/estimates
export async function listEstimates(_req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const rows = await prisma.estimate.findMany({
    where: { tenantId },
    include: { customer: true, vehicle: true, workOrder: true },
    orderBy: { createdAt: "desc" },
  });
  res.json(rows);
}

// POST /api/estimates
export async function createEstimate(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = EstimateCreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { customerId, vehicleId } = parsed.data;

  // tenant ownership checks (optional but good)
  const [cust, veh] = await Promise.all([
    prisma.customer.findFirst({ where: { id: customerId, tenantId } }),
    prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId } }),
  ]);
  if (!cust) return res.status(400).json({ error: "Invalid customerId" });
  if (!veh) return res.status(400).json({ error: "Invalid vehicleId" });

  const est = await prisma.estimate.create({
    data: {
      tenantId,
      customerId,
      vehicleId,
      status: "DRAFT",
      total: 0,
    },
  });

  res.status(201).json(est);
}

// GET /api/estimates/:id
export async function getEstimate(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const row = await prisma.estimate.findFirst({
    where: { id, tenantId },
    include: {
      customer: true,
      vehicle: true,
      workOrder: true,
      items: true,
    },
  });
  if (!row) return res.status(404).json({ error: "Estimate not found" });
  res.json(row);
}

// POST /api/estimates/:id/items
export async function addEstimateItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const estimateId = req.params.id;

  const est = await prisma.estimate.findFirst({ where: { id: estimateId, tenantId } });
  if (!est) return res.status(404).json({ error: "Estimate not found" });

  const parsed = EstimateItemCreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { description, qty, unitPrice } = parsed.data;
  const total = qty * unitPrice;

  const item = await prisma.estimateItem.create({
    data: { estimateId, description, qty, unitPrice, total },
  });

  await recalcEstimateTotal(estimateId, tenantId);

  res.status(201).json(item);
}

// PATCH /api/estimates/:id/items/:itemId
export async function updateEstimateItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const estimateId = req.params.id;
  const itemId = req.params.itemId;

  const est = await prisma.estimate.findFirst({ where: { id: estimateId, tenantId } });
  if (!est) return res.status(404).json({ error: "Estimate not found" });

  const parsed = EstimateItemUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const current = await prisma.estimateItem.findUnique({ where: { id: itemId } });
  if (!current || current.estimateId !== estimateId) {
    return res.status(404).json({ error: "Item not found" });
  }

  const nextQty = parsed.data.qty ?? current.qty;
  const nextUnit = parsed.data.unitPrice ?? Number(current.unitPrice);
  const nextTotal = nextQty * nextUnit;

  const updated = await prisma.estimateItem.update({
    where: { id: itemId },
    data: {
      description: parsed.data.description ?? current.description,
      qty: nextQty,
      unitPrice: nextUnit,
      total: nextTotal,
    },
  });

  await recalcEstimateTotal(estimateId, tenantId);

  res.json(updated);
}

// DELETE /api/estimates/:id/items/:itemId
export async function deleteEstimateItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const estimateId = req.params.id;
  const itemId = req.params.itemId;

  const est = await prisma.estimate.findFirst({ where: { id: estimateId, tenantId } });
  if (!est) return res.status(404).json({ error: "Estimate not found" });

  const current = await prisma.estimateItem.findUnique({ where: { id: itemId } });
  if (!current || current.estimateId !== estimateId) {
    return res.status(404).json({ error: "Item not found" });
  }

  await prisma.estimateItem.delete({ where: { id: itemId } });
  await recalcEstimateTotal(estimateId, tenantId);

  res.status(204).end();
}

// POST /api/estimates/:id/convert  -> Work Order
export async function convertToWO(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const estimateId = req.params.id;

  const est = await prisma.estimate.findFirst({
    where: { id: estimateId, tenantId },
    include: { items: true, workOrder: true },
  });
  if (!est) return res.status(404).json({ error: "Estimate not found" });

  if (est.workOrder) {
    // already converted; return existing WO
    const existing = await prisma.workOrder.findFirst({
      where: { id: est.workOrder.id, tenantId },
      include: { items: true },
    });
    return res.json(existing);
  }

  const wo = await prisma.workOrder.create({
    data: {
      tenantId,
      customerId: est.customerId,
      vehicleId: est.vehicleId,
      estimateId: est.id,
      status: "OPEN",
      subtotal: 0,
      tax: 0,
      total: 0,
    },
  });

  // copy items
  for (const it of est.items) {
    await prisma.workOrderItem.create({
      data: {
        workOrderId: wo.id,
        kind: "LABOR",
        description: it.description,
        qty: it.qty,
        unitPrice: it.unitPrice,
        total: it.total,
      },
    });
  }

  // totals are recalculated on WO side when items mutate; for now quick recompute
  const woItems = await prisma.workOrderItem.findMany({ where: { workOrderId: wo.id } });
  const subtotal = woItems.reduce((s, x) => s + Number(x.total), 0);
  const settings = await prisma.setting.findUnique({ where: { tenantId } });
  const taxRate = Number(settings?.taxRate ?? 0);
  const tax = Number(((subtotal * taxRate) / 100).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  const final = await prisma.workOrder.update({
    where: { id: wo.id, tenantId },
    data: { subtotal, tax, total },
    include: { items: true },
  });

  // mark estimate approved (optional)
  await prisma.estimate.update({
    where: { id: est.id, tenantId },
    data: { status: "APPROVED" },
  });

  res.status(201).json(final);
}
