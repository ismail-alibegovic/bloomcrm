import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeLineTotalMinor, computeTreatmentPlanTotals } from "@/lib/money";

const updateItemSchema = z.object({
  procedureName: z.string().min(1).max(200).optional(),
  toothFdi: z.string().max(10).nullable().optional(),
  surfaces: z.array(z.string().max(5)).optional(),
  quantity: z.number().int().min(1).max(32).optional(),
  unitPriceMinor: z.number().int().min(0).optional(),
  discountMinor: z.number().int().min(0).optional(),
  estimatedDurationMinutes: z.number().int().min(5).max(480).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  stage: z.number().int().min(1).max(10).optional(),
  status: z
    .enum(["PROPOSED", "ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "DECLINED"])
    .optional(),
  notes: z.string().max(500).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:write");
    const { itemId } = await context.params;

    const existing = await prisma.treatmentItem.findFirst({
      where: { id: itemId, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Treatment item not found" }, { status: 404 });
    }

    const parsed = updateItemSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const d = parsed.data;
    const qty = d.quantity ?? existing.quantity;
    const unit = d.unitPriceMinor ?? existing.unitPriceMinor;
    const disc = d.discountMinor ?? existing.discountMinor;
    const totalMinor = computeLineTotalMinor(qty, unit, disc);

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.treatmentItem.update({
        where: { id: existing.id },
        data: {
          ...d,
          totalMinor,
          completedAt:
            d.status === "COMPLETED"
              ? existing.completedAt ?? new Date()
              : d.status
                ? null
                : existing.completedAt,
        },
      });

      const allItems = await tx.treatmentItem.findMany({
        where: { treatmentPlanId: existing.treatmentPlanId },
        select: { totalMinor: true, status: true },
      });
      const totals = computeTreatmentPlanTotals(allItems);

      await tx.treatmentPlan.update({
        where: { id: existing.treatmentPlanId },
        data: totals,
      });

      return item;
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:write");
    const { itemId } = await context.params;

    const existing = await prisma.treatmentItem.findFirst({
      where: { id: itemId, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Treatment item not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.treatmentItem.delete({ where: { id: existing.id } });
      const remaining = await tx.treatmentItem.findMany({
        where: { treatmentPlanId: existing.treatmentPlanId },
        select: { totalMinor: true, status: true },
      });
      const totals = computeTreatmentPlanTotals(remaining);
      await tx.treatmentPlan.update({
        where: { id: existing.treatmentPlanId },
        data: totals,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
