import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { z } from "zod";

const CreatePaymentSchema = z.object({
  method: z.enum(["CASH","CARD","UPI","NETBANKING","BANK_TRANSFER","OTHER"]),
  amount: z.number().positive().max(10_000_000),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

function round2(n: number) { return Math.round(n * 100) / 100; }

export async function addPayment(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id; // invoice id

  const parsed = CreatePaymentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId },
    include: { payments: true },
  });
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  if (inv.status === "VOID") return res.status(400).json({ error: "Invoice is void" });

  // Create payment
  await prisma.payment.create({
    data: {
      tenantId,
      invoiceId: inv.id,
      method: parsed.data.method,
      amount: parsed.data.amount,
      reference: parsed.data.reference ?? null,
      notes: parsed.data.notes ?? null,
    },
  });

  // Re-fetch and auto-close if fully paid
  const updated = await prisma.invoice.findUnique({
    where: { id: inv.id },
    include: { items: true, payments: true, customer: true, vehicle: true, workOrder: true },
  });

  const paid = round2((updated?.payments || []).reduce((s, p) => s + Number(p.amount), 0));
  const total = Number(updated?.total ?? 0);

  if (updated && paid >= total && updated.status !== "PAID") {
    const closed = await prisma.invoice.update({
      where: { id: updated.id },
      data: { status: "PAID" },
      include: { items: true, payments: true, customer: true, vehicle: true, workOrder: true },
    });
    return res.status(201).json(closed);
  }

  return res.status(201).json(updated);
}

export async function listPayments(req: Request, res: Response) {
  const tenantId = res.locals.tenantId as string;
  const id = req.params.id;
  const payments = await prisma.payment.findMany({
    where: { tenantId, invoiceId: id },
    orderBy: { createdAt: "asc" },
  });
  res.json(payments);
}
