import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeInvoiceFinancials } from "@/lib/money";
import { recordAuditLog } from "@/lib/audit/logger";

const paymentSchema = z.object({
  amountMinor: z.number().int().positive(),
  method: z.enum(["CASH", "CARD", "BANK_TRANSFER", "INSURANCE", "OTHER"]).default("CASH"),
  reference: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("billing:write");
    const { id: invoiceId } = await context.params;

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, clinicId: ctx.clinicId },
      include: { items: true, payments: true, adjustments: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (invoice.status === "VOID") {
      return NextResponse.json({ error: "Cannot pay a voided invoice" }, { status: 400 });
    }

    const parsed = paymentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment payload" }, { status: 400 });
    }

    const d = parsed.data;
    if (d.amountMinor > invoice.balanceMinor) {
      return NextResponse.json(
        { error: "Payment exceeds outstanding invoice balance" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          clinicId: ctx.clinicId,
          invoiceId: invoice.id,
          amountMinor: d.amountMinor,
          method: d.method,
          reference: d.reference ?? null,
          notes: d.notes ?? null,
          recordedById: ctx.userId,
        },
      });

      const grossPaid =
        invoice.payments.reduce((s, p) => s + p.amountMinor, 0) + d.amountMinor;
      const refunds = invoice.adjustments
        .filter((a) => a.type === "REFUND")
        .reduce((s, a) => s + a.amountMinor, 0);
      const extraDiscounts = invoice.adjustments
        .filter((a) => a.type === "DISCOUNT")
        .reduce((s, a) => s + a.amountMinor, 0);

      const financials = computeInvoiceFinancials({
        items: invoice.items,
        invoiceDiscountMinor: invoice.discountMinor + extraDiscounts,
        paidMinor: grossPaid,
        refundMinor: refunds,
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          totalMinor: financials.totalMinor,
          paidMinor: financials.paidMinor,
          balanceMinor: financials.balanceMinor,
          status: financials.status,
        },
        include: {
          items: { orderBy: { sortOrder: "asc" } },
          payments: { orderBy: { paidAt: "desc" } },
          adjustments: { orderBy: { createdAt: "desc" } },
        },
      });

      return { payment, invoice: updatedInvoice };
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "PAYMENT_RECORD",
      resourceType: "Payment",
      resourceId: result.payment.id,
      metadata: {
        invoiceId: invoice.id,
        amountMinor: d.amountMinor,
        method: d.method,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
