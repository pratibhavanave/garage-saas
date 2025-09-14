// server/src/modules/invoices/invoice.controller.ts
import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

/* ========== Zod Schemas ========== */
const CreateFromWOSchema = z.object({
  workOrderId: z.string().min(1),
});

const AddPaymentSchema = z.object({
  amount: z.number().positive(),
  method: z.enum(["CASH", "CARD", "UPI", "NETBANKING", "BANK_TRANSFER", "OTHER"]),
  reference: z.string().optional(),
});

/* ========== Helpers ========== */
function recalcInvoiceStatus(total: number, paid: number) {
  if (paid <= 0) return "SENT" as const;       // or DRAFT if you prefer
  if (paid < total) return "PARTIAL" as const;
  return "PAID" as const;
}

/* ========== Controllers ========== */

// GET /api/invoices
export async function listInvoices(_req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;

  const rows = await prisma.invoice.findMany({
    where: { tenantId },
    include: {
      customer: true,
      vehicle: true,
      workOrder: true,
      payments: true,   // ✅ keep payments
    },
    orderBy: { createdAt: "desc" },
  });

  res.json(rows);
}

// GET /api/invoices/:id
export async function getInvoice(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId },
    include: {
      customer: true,
      vehicle: true,
      workOrder: true,
      payments: true,
    },
  });

  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  res.json(inv);
}

// POST /api/invoices  { workOrderId }
export async function createInvoiceFromWorkOrder(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const parsed = CreateFromWOSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { workOrderId } = parsed.data;

  const wo = await prisma.workOrder.findFirst({
    where: { id: workOrderId, tenantId },
    include: { customer: true, vehicle: true, invoice: true },
  });
  if (!wo) return res.status(404).json({ error: "Work order not found" });
  if (wo.invoice) return res.status(409).json({ error: "Invoice already exists for this WO" });

  const inv = await prisma.invoice.create({
    data: {
      tenantId,
      customerId: wo.customerId,
      vehicleId: wo.vehicleId,
      workOrderId: wo.id,
      subtotal: wo.subtotal,
      tax: wo.tax,
      total: wo.total,
      status: "DRAFT",
    },
    include: {
      customer: true,
      vehicle: true,
      workOrder: true,
      payments: true,
    },
  });

  res.status(201).json(inv);
}

// GET /api/invoices/:id/payments
export async function listPayments(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId },
    select: { id: true },
  });
  if (!inv) return res.status(404).json({ error: "Invoice not found" });

  const payments = await prisma.payment.findMany({
    where: { tenantId, invoiceId: id },
    orderBy: { createdAt: "asc" },
  });

  res.json(payments);
}

// POST /api/invoices/:id/payments
export async function addPayment(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;

  const parsed = AddPaymentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId },
  });
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  if (inv.status === "VOID") return res.status(400).json({ error: "Invoice is void" });

  // create payment
  await prisma.payment.create({
    data: {
      tenantId,
      invoiceId: inv.id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference || null,
    },
  });

  // recompute paid & update status
  const payments = await prisma.payment.findMany({
    where: { tenantId, invoiceId: inv.id },
  });
  const paid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const nextStatus = recalcInvoiceStatus(Number(inv.total), paid);

  const updated = await prisma.invoice.update({
    where: { id: inv.id },
    data: { status: nextStatus },
    include: {
      customer: true,
      vehicle: true,
      workOrder: true,
      payments: true,
    },
  });

  res.status(201).json(updated);
}
