import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("billing:read");
    const { id } = await context.params;

    const invoice = await prisma.invoice.findFirst({
      where: { id, clinicId: ctx.clinicId },
      include: {
        clinic: { select: { name: true, address: true, city: true, phone: true, email: true, website: true, documentHeader: true, documentFooter: true } },
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true, phone: true, email: true, address: true, city: true } },
        items: { orderBy: { sortOrder: "asc" } },
        payments: {
          include: { recordedBy: { select: { id: true, fullName: true } } },
          orderBy: { paidAt: "desc" },
        },
        adjustments: {
          include: { recordedBy: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    return NextResponse.json({ invoice });
  } catch (err) {
    return authErrorResponse(err);
  }
}
