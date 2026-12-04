import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const assessmentEnum = z.enum(["NOT_ASSESSED", "NONE_REPORTED", "KNOWN"]);

const updateMedicalHistorySchema = z.object({
  allergiesStatus: assessmentEnum,
  allergies: z.array(z.string().max(120)).default([]),
  medicationsStatus: assessmentEnum,
  medications: z.array(z.string().max(120)).default([]),
  chronicConditionsStatus: assessmentEnum,
  chronicConditions: z.array(z.string().max(120)).default([]),
  previousMedicalHistory: z.string().max(2000).nullable().optional(),
  previousDentalHistory: z.string().max(2000).nullable().optional(),
  surgicalHistoryStatus: assessmentEnum,
  surgicalHistory: z.string().max(2000).nullable().optional(),
  smokingStatus: z.enum(["not_assessed", "never", "former", "current"]),
  pregnancyStatus: z.enum(["not_assessed", "not_applicable", "not_pregnant", "pregnant"]),
  bleedingDisorder: assessmentEnum,
  otherClinicalNotes: z.string().max(3000).nullable().optional(),
  clinicalAlertBanner: z.string().max(300).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("medical_history:read");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const medicalHistory = await prisma.patientMedicalHistory.findFirst({
      where: { patientId, clinicId: ctx.clinicId },
      include: { updatedBy: { select: { id: true, fullName: true } } },
    });

    return NextResponse.json({ medicalHistory });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("medical_history:write");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const parsed = updateMedicalHistorySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid medical history payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const updated = await prisma.patientMedicalHistory.upsert({
      where: { patientId },
      create: {
        clinicId: ctx.clinicId,
        patientId,
        ...d,
        updatedById: ctx.userId,
      },
      update: {
        ...d,
        updatedById: ctx.userId,
      },
      include: { updatedBy: { select: { id: true, fullName: true } } },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "MEDICAL_HISTORY_UPDATE",
      resourceType: "PatientMedicalHistory",
      resourceId: updated.id,
      metadata: {
        patientId,
        allergiesStatus: updated.allergiesStatus,
        medicationsStatus: updated.medicationsStatus,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ medicalHistory: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
