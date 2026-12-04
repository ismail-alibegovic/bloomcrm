import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeInvoiceFinancials } from "@/lib/money";
import { recordAuditLog } from "@/lib/audit/logger";

const adjustmentSchema = z.object({
  type: z.enum(["DISCOUNT", "REFUND", "VOID_CORRECTION"]),
  amountMinor: z.number().int().min(0),
  reason: z.string().min(2).max(400),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("billing:adjust");
    const { id: invoiceId } = await context.params;

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, clinicId: ctx.clinicId },
      include: { items: true, payments: true, adjustments: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const parsed = adjustmentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid adjustment payload" }, { status: 400 });
    }

    const d = parsed.data;
    if (d.type === "REFUND" && d.amountMinor > invoice.paidMinor) {
      return NextResponse.json({ error: "Refund cannot exceed paid amount" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const adj = await tx.paymentAdjustment.create({
        data: {
          clinicId: ctx.clinicId,
          invoiceId: invoice.id,
          type: d.type,
          amountMinor: d.amountMinor,
          reason: d.reason.trim(),
          recordedById: ctx.userId,
        },
      });

      const grossPaid = invoice.payments.reduce((s, p) => s + p.amountMinor, 0);
      const refunds =
        invoice.adjustments
          .filter((a) => a.type === "REFUND")
          .reduce((s, a) => s + a.amountMinor, 0) +
        (d.type === "REFUND" ? d.amountMinor : 0);

      const newDiscountMinor =
        invoice.discountMinor + (d.type === "DISCOUNT" ? d.amountMinor : 0);

      const financials = computeInvoiceFinancials({
        items: invoice.items,
        invoiceDiscountMinor: newDiscountMinor,
        paidMinor: grossPaid,
        refundMinor: refunds,
        isVoid: d.type === "VOID_CORRECTION",
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          discountMinor: financials.discountMinor,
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

      return { adjustment: adj, invoice: updatedInvoice };
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: `INVOICE_ADJUSTMENT_${d.type}`,
      resourceType: "PaymentAdjustment",
      resourceId: result.adjustment.id,
      metadata: { invoiceId: invoice.id, amountMinor: d.amountMinor },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
