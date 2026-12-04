import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeLineTotalMinor, computeTreatmentPlanTotals } from "@/lib/money";

const addItemSchema = z.object({
  serviceId: z.string().optional().nullable(),
  procedureName: z.string().min(1).max(200),
  toothFdi: z.string().max(10).optional().nullable(),
  surfaces: z.array(z.string().max(5)).optional().default([]),
  quantity: z.number().int().min(1).max(32).default(1),
  unitPriceMinor: z.number().int().min(0),
  discountMinor: z.number().int().min(0).default(0),
  estimatedDurationMinutes: z.number().int().min(5).max(480).default(30),
  priority: z.number().int().min(1).max(5).default(1),
  stage: z.number().int().min(1).max(10).default(1),
  notes: z.string().max(500).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:write");
    const { id: planId } = await context.params;

    const plan = await prisma.treatmentPlan.findFirst({
      where: { id: planId, clinicId: ctx.clinicId },
      include: { items: true },
    });
    if (!plan) {
      return NextResponse.json({ error: "Treatment plan not found" }, { status: 404 });
    }

    const parsed = addItemSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid treatment item" }, { status: 400 });
    }

    const d = parsed.data;
    const totalMinor = computeLineTotalMinor(d.quantity, d.unitPriceMinor, d.discountMinor);

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.treatmentItem.create({
        data: {
          clinicId: ctx.clinicId,
          treatmentPlanId: plan.id,
          patientId: plan.patientId,
          serviceId: d.serviceId ?? null,
          procedureName: d.procedureName.trim(),
          toothFdi: d.toothFdi ?? null,
          surfaces: d.surfaces ?? [],
          quantity: d.quantity,
          unitPriceMinor: d.unitPriceMinor,
          discountMinor: d.discountMinor,
          totalMinor,
          estimatedDurationMinutes: d.estimatedDurationMinutes,
          priority: d.priority,
          stage: d.stage,
          status: "PROPOSED",
          assignedDentistId: plan.responsibleDentistId,
          notes: d.notes ?? null,
          sortOrder: plan.items.length + 1,
        },
      });

      const allItems = await tx.treatmentItem.findMany({
        where: { treatmentPlanId: plan.id },
        select: { totalMinor: true, status: true },
      });
      const totals = computeTreatmentPlanTotals(allItems);

      const updatedPlan = await tx.treatmentPlan.update({
        where: { id: plan.id },
        data: totals,
      });

      return { item, updatedPlan };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
