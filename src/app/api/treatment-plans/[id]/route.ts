import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const updatePlanSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(["PROPOSED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "DECLINED"]).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:read");
    const { id } = await context.params;

    const plan = await prisma.treatmentPlan.findFirst({
      where: { id, clinicId: ctx.clinicId },
      include: {
        clinic: { select: { name: true, address: true, city: true, phone: true, email: true, website: true, currency: true, documentHeader: true, documentFooter: true } },
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true, dateOfBirth: true, phone: true, email: true } },
        responsibleDentist: { select: { id: true, fullName: true } },
        items: { orderBy: [{ stage: "asc" }, { sortOrder: "asc" }] },
      },
    });
    if (!plan) {
      return NextResponse.json({ error: "Treatment plan not found" }, { status: 404 });
    }
    return NextResponse.json({ treatmentPlan: plan });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:write");
    const { id } = await context.params;

    const existing = await prisma.treatmentPlan.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Treatment plan not found" }, { status: 404 });
    }

    const parsed = updatePlanSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const updated = await prisma.treatmentPlan.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        responsibleDentist: { select: { id: true, fullName: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    return NextResponse.json({ treatmentPlan: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
