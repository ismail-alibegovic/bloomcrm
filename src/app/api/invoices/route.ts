import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeInvoiceFinancials, computeLineTotalMinor } from "@/lib/money";
import { recordAuditLog } from "@/lib/audit/logger";

const invoiceItemSchema = z.object({
  treatmentItemId: z.string().optional().nullable(),
  serviceId: z.string().optional().nullable(),
  description: z.string().min(1).max(250),
  toothFdi: z.string().max(10).optional().nullable(),
  quantity: z.number().int().min(1).max(50).default(1),
  unitPriceMinor: z.number().int().min(0),
  discountMinor: z.number().int().min(0).default(0),
});

const createInvoiceSchema = z.object({
  patientId: z.string().min(1),
  discountMinor: z.number().int().min(0).default(0),
  notes: z.string().max(1000).optional().nullable(),
  dueAt: z.string().optional().nullable(),
  items: z.array(invoiceItemSchema).min(1),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("billing:read");
    const patientId = req.nextUrl.searchParams.get("patientId");
    const status = req.nextUrl.searchParams.get("status");

    const invoices = await prisma.invoice.findMany({
      where: {
        clinicId: ctx.clinicId,
        ...(patientId ? { patientId } : {}),
        ...(status && status !== "ALL" ? { status: status as never } : {}),
      },
      include: {
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
        items: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { paidAt: "desc" } },
        adjustments: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { issuedAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ invoices });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("billing:write");
    const parsed = createInvoiceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid invoice payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const patient = await prisma.patient.findFirst({
      where: { id: d.patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const clinic = await prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { currency: true },
    });

    const preparedItems = d.items.map((item, idx) => ({
      clinicId: ctx.clinicId,
      treatmentItemId: item.treatmentItemId ?? null,
      serviceId: item.serviceId ?? null,
      description: item.description.trim(),
      toothFdi: item.toothFdi ?? null,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      discountMinor: item.discountMinor,
      totalMinor: computeLineTotalMinor(item.quantity, item.unitPriceMinor, item.discountMinor),
      sortOrder: idx + 1,
    }));

    const financials = computeInvoiceFinancials({
      items: preparedItems,
      invoiceDiscountMinor: d.discountMinor,
      paidMinor: 0,
    });

    const invoice = await prisma.$transaction(async (tx) => {
      const count = await tx.invoice.count({ where: { clinicId: ctx.clinicId } });
      const invoiceNumber = `INV-${new Date().getUTCFullYear()}-${String(1001 + count)}`;

      return tx.invoice.create({
        data: {
          clinicId: ctx.clinicId,
          patientId: d.patientId,
          invoiceNumber,
          currency: clinic?.currency ?? "BAM",
          ...financials,
          dueAt: d.dueAt ? new Date(d.dueAt) : null,
          notes: d.notes ?? null,
          items: { create: preparedItems },
        },
        include: {
          patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
          items: { orderBy: { sortOrder: "asc" } },
          payments: true,
          adjustments: true,
        },
      });
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "INVOICE_CREATE",
      resourceType: "Invoice",
      resourceId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber, totalMinor: invoice.totalMinor },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
