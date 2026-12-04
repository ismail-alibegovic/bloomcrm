import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

const createNoteSchema = z.object({
  encounterId: z.string().optional().nullable(),
  visitDate: z.string().optional(),
  status: z.enum(["DRAFT", "FINALIZED"]).optional(),
  chiefComplaint: z.string().max(2000).optional().nullable(),
  clinicalFindings: z.string().max(4000).optional().nullable(),
  assessment: z.string().max(3000).optional().nullable(),
  proceduresPerformed: z.string().max(4000).optional().nullable(),
  treatmentPlanSummary: z.string().max(3000).optional().nullable(),
  followUpRecommendation: z.string().max(2000).optional().nullable(),
  additionalNotes: z.string().max(3000).optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:read");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const notes = await prisma.clinicalNote.findMany({
      where: { patientId, clinicId: ctx.clinicId },
      include: {
        author: { select: { id: true, fullName: true } },
        finalizedBy: { select: { id: true, fullName: true } },
        amendments: {
          include: { author: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { visitDate: "desc" },
    });

    return NextResponse.json({ notes });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:write");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const parsed = createNoteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clinical note payload" }, { status: 400 });
    }

    const d = parsed.data;
    const requestedStatus = d.status ?? "DRAFT";
    if (
      requestedStatus === "FINALIZED" &&
      !hasPermission(ctx.clinicRole, "clinical_notes:finalize", ctx.permissions)
    ) {
      return NextResponse.json(
        { error: "Only authorized dentists can finalize clinical notes" },
        { status: 403 },
      );
    }

    const note = await prisma.clinicalNote.create({
      data: {
        clinicId: ctx.clinicId,
        patientId,
        encounterId: d.encounterId ?? null,
        authorId: ctx.userId,
        visitDate: d.visitDate ? new Date(d.visitDate) : new Date(),
        status: requestedStatus,
        chiefComplaint: d.chiefComplaint ?? null,
        clinicalFindings: d.clinicalFindings ?? null,
        assessment: d.assessment ?? null,
        proceduresPerformed: d.proceduresPerformed ?? null,
        treatmentPlanSummary: d.treatmentPlanSummary ?? null,
        followUpRecommendation: d.followUpRecommendation ?? null,
        additionalNotes: d.additionalNotes ?? null,
        finalizedAt: requestedStatus === "FINALIZED" ? new Date() : null,
        finalizedById: requestedStatus === "FINALIZED" ? ctx.userId : null,
      },
      include: {
        author: { select: { id: true, fullName: true } },
        finalizedBy: { select: { id: true, fullName: true } },
        amendments: true,
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action:
        requestedStatus === "FINALIZED"
          ? "CLINICAL_NOTE_CREATE_FINALIZED"
          : "CLINICAL_NOTE_CREATE_DRAFT",
      resourceType: "ClinicalNote",
      resourceId: note.id,
      metadata: { patientId, status: note.status },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
