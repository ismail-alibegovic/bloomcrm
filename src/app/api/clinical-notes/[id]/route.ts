import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const updateNoteSchema = z.object({
  chiefComplaint: z.string().max(2000).nullable().optional(),
  clinicalFindings: z.string().max(4000).nullable().optional(),
  assessment: z.string().max(3000).nullable().optional(),
  proceduresPerformed: z.string().max(4000).nullable().optional(),
  treatmentPlanSummary: z.string().max(3000).nullable().optional(),
  followUpRecommendation: z.string().max(2000).nullable().optional(),
  additionalNotes: z.string().max(3000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:write");
    const { id } = await context.params;

    const existing = await prisma.clinicalNote.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Clinical note not found" }, { status: 404 });
    }
    if (existing.status === "FINALIZED") {
      return NextResponse.json(
        {
          error: "Finalized clinical notes cannot be modified directly. Add an amendment instead.",
          code: "FINALIZED_NOTE_IMMUTABLE",
        },
        { status: 409 },
      );
    }

    const parsed = updateNoteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const updated = await prisma.clinicalNote.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        author: { select: { id: true, fullName: true } },
        finalizedBy: { select: { id: true, fullName: true } },
        amendments: true,
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "CLINICAL_NOTE_UPDATE_DRAFT",
      resourceType: "ClinicalNote",
      resourceId: existing.id,
      metadata: { patientId: existing.patientId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ note: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
