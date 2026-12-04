import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { computeLineTotalMinor, computeTreatmentPlanTotals } from "@/lib/money";
import { recordAuditLog } from "@/lib/audit/logger";

const itemInputSchema = z.object({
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

const createPlanSchema = z.object({
  patientId: z.string().min(1),
  encounterId: z.string().optional().nullable(),
  responsibleDentistId: z.string().optional(),
  name: z.string().min(1).max(200),
  notes: z.string().max(2000).optional().nullable(),
  items: z.array(itemInputSchema).default([]),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:read");
    const patientId = req.nextUrl.searchParams.get("patientId");
    const status = req.nextUrl.searchParams.get("status");

    const plans = await prisma.treatmentPlan.findMany({
      where: {
        clinicId: ctx.clinicId,
        ...(patientId ? { patientId } : {}),
        ...(status && status !== "ALL" ? { status: status as never } : {}),
      },
      include: {
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
        responsibleDentist: { select: { id: true, fullName: true } },
        items: {
          include: {
            service: { select: { id: true, code: true, nameBs: true, nameEn: true } },
            assignedDentist: { select: { id: true, fullName: true } },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ treatmentPlans: plans });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("treatment_plans:write");
    const parsed = createPlanSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid treatment plan payload", details: parsed.error.flatten() },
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

    const dentistId = d.responsibleDentistId || ctx.userId;
    const itemsPrepared = d.items.map((item, idx) => ({
      clinicId: ctx.clinicId,
      patientId: d.patientId,
      serviceId: item.serviceId ?? null,
      procedureName: item.procedureName.trim(),
      toothFdi: item.toothFdi ?? null,
      surfaces: item.surfaces ?? [],
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      discountMinor: item.discountMinor,
      totalMinor: computeLineTotalMinor(item.quantity, item.unitPriceMinor, item.discountMinor),
      estimatedDurationMinutes: item.estimatedDurationMinutes,
      priority: item.priority,
      stage: item.stage,
      status: "PROPOSED" as const,
      assignedDentistId: dentistId,
      notes: item.notes ?? null,
      sortOrder: idx + 1,
    }));

    const totals = computeTreatmentPlanTotals(itemsPrepared);

    const plan = await prisma.treatmentPlan.create({
      data: {
        clinicId: ctx.clinicId,
        patientId: d.patientId,
        encounterId: d.encounterId ?? null,
        responsibleDentistId: dentistId,
        name: d.name.trim(),
        notes: d.notes ?? null,
        ...totals,
        items: { create: itemsPrepared },
      },
      include: {
        responsibleDentist: { select: { id: true, fullName: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "TREATMENT_PLAN_CREATE",
      resourceType: "TreatmentPlan",
      resourceId: plan.id,
      metadata: { patientId: d.patientId, itemsCount: itemsPrepared.length, estimatedTotalMinor: plan.estimatedTotalMinor },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ treatmentPlan: plan }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
