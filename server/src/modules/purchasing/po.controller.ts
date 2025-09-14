import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreatePOSchema = z.object({
  supplierId: z.string().min(1),
  notes: z.string().optional(),
});

const AddItemSchema = z.object({
  partId: z.string().optional(), // allow ad-hoc description lines
  description: z.string().min(1),
  qtyOrdered: z.number().int().positive().max(1_000_000),
  unitCost: z.number().nonnegative().max(10_000_000),
});

const UpdatePOSchema = z.object({
  status: z.enum(["DRAFT", "APPROVED", "PARTIAL", "RECEIVED", "CANCELLED"]).optional(),
  notes: z.string().optional(),
  supplierId: z.string().optional(),
});

const ReceiveSchema = z.object({
  reference: z.string().optional(),
  items: z.array(
    z.object({
      poItemId: z.string().min(1),
      qty: z.number().int().positive().max(1_000_000),
      unitCost: z.number().nonnegative().max(10_000_000).optional(), // default to PO line cost
    })
  ).min(1),
});

export async function listPOs(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const status = (req.query.status as string | undefined) as
    | "DRAFT" | "APPROVED" | "PARTIAL" | "RECEIVED" | "CANCELLED" | undefined;

  const rows = await prisma.purchaseOrder.findMany({
    where: { tenantId, ...(status ? { status } : {}) },
    orderBy: { createdAt: "desc" },
    include: {
      supplier: true,
      items: { include: { part: true } },
      grns: { include: { items: true } },
    },
  });

  res.json(rows);
}

export async function createPO(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreatePOSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const supplier = await prisma.supplier.findFirst({
    where: { id: parsed.data.supplierId, tenantId, active: true },
  });
  if (!supplier) return res.status(404).json({ error: "Supplier not found or inactive" });

  const po = await prisma.purchaseOrder.create({
    data: { tenantId, supplierId: supplier.id, notes: parsed.data.notes || null },
    include: { supplier: true, items: true, grns: true },
  });

  res.status(201).json(po);
}

export async function addPOItem(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;
  const parsed = AddItemSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const po = await prisma.purchaseOrder.findFirst({ where: { id, tenantId } });
  if (!po) return res.status(404).json({ error: "PO not found" });
  if (po.status === "CANCELLED" || po.status === "RECEIVED") {
    return res.status(400).json({ error: "PO is closed" });
  }

  if (parsed.data.partId) {
    const part = await prisma.part.findFirst({ where: { id: parsed.data.partId, tenantId } });
    if (!part) return res.status(404).json({ error: "Part not found" });
  }

  const total = Math.round(parsed.data.qtyOrdered * parsed.data.unitCost * 100) / 100;

  const item = await prisma.purchaseOrderItem.create({
    data: {
      purchaseOrderId: po.id,
      partId: parsed.data.partId || null,
      description: parsed.data.description,
      qtyOrdered: parsed.data.qtyOrdered,
      unitCost: parsed.data.unitCost,
      totalCost: total,
    },
    include: { part: true },
  });

  res.status(201).json(item);
}

export async function updatePO(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;
  const parsed = UpdatePOSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const po = await prisma.purchaseOrder.findFirst({ where: { id, tenantId } });
  if (!po) return res.status(404).json({ error: "PO not found" });

  // allow status change, notes, supplier change
  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      ...parsed.data,
      notes: parsed.data.notes ?? po.notes,
    },
    include: {
      supplier: true,
      items: { include: { part: true } },
      grns: true,
    },
  });

  res.json(updated);
}

export async function receivePO(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = ReceiveSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const po = await prisma.purchaseOrder.findFirst({
    where: { id, tenantId },
    include: { items: true },
  });
  if (!po) return res.status(404).json({ error: "PO not found" });
  if (po.status === "CANCELLED" || po.status === "RECEIVED") {
    return res.status(400).json({ error: "PO is closed" });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Validate items + compute
      const byId = new Map(po.items.map((i) => [i.id, i]));
      const grnItemsData: {
        poItemId: string;
        partId: string | null;
        qty: number;
        unitCost: number;
      }[] = [];

      for (const it of parsed.data.items) {
        const line = byId.get(it.poItemId);
        if (!line) throw new Error(`Invalid poItemId: ${it.poItemId}`);
        const remaining = line.qtyOrdered - line.qtyReceived;
        if (it.qty > remaining) throw new Error(`Qty ${it.qty} exceeds remaining ${remaining} for item ${it.poItemId}`);
        const unitCost = it.unitCost ?? Number(line.unitCost);

        grnItemsData.push({
          poItemId: line.id,
          partId: line.partId ?? null,
          qty: it.qty,
          unitCost,
        });
      }

      // Create GRN
      const grn = await tx.grn.create({
        data: {
          tenantId,
          purchaseOrderId: po.id,
          reference: parsed.data.reference || null,
        },
      });

      // Create GRN items + update PO items + increment stock
      for (const g of grnItemsData) {
        await tx.grnItem.create({
          data: {
            grnId: grn.id,
            poItemId: g.poItemId,
            partId: g.partId,
            qty: g.qty,
            unitCost: g.unitCost,
          },
        });

        // Update received count
        await tx.purchaseOrderItem.update({
          where: { id: g.poItemId },
          data: { qtyReceived: { increment: g.qty } },
        });

        // Increment stock for catalog parts
        if (g.partId) {
          await tx.part.update({
            where: { id: g.partId },
            data: { stockQty: { increment: g.qty } },
          });
        }
      }

      // Refresh items to compute status
      const freshItems = await tx.purchaseOrderItem.findMany({
        where: { purchaseOrderId: po.id },
        select: { qtyOrdered: true, qtyReceived: true },
      });

      let newStatus: "PARTIAL" | "RECEIVED" | "APPROVED" = "APPROVED";
      const allReceived = freshItems.every((i) => i.qtyReceived >= i.qtyOrdered);
      const someReceived = freshItems.some((i) => i.qtyReceived > 0);

      if (allReceived) newStatus = "RECEIVED";
      else if (someReceived) newStatus = "PARTIAL";
      else newStatus = po.status === "DRAFT" ? "APPROVED" : po.status;

      const updatedPO = await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: newStatus },
        include: {
          supplier: true,
          items: { include: { part: true } },
          grns: { include: { items: true } },
        },
      });

      return { grn, po: updatedPO };
    });

    res.status(201).json(result);
  } catch (e: any) {
    return res.status(400).json({ error: String(e?.message || e) });
  }
}
