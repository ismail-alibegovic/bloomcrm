import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const amendmentSchema = z.object({
  reason: z.string().min(2).max(300),
  amendmentText: z.string().min(2).max(4000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:finalize");
    const { id } = await context.params;

    const note = await prisma.clinicalNote.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!note) {
      return NextResponse.json({ error: "Clinical note not found" }, { status: 404 });
    }
    if (note.status !== "FINALIZED") {
      return NextResponse.json(
        { error: "Amendments can only be added to finalized clinical notes" },
        { status: 400 },
      );
    }

    const parsed = amendmentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Reason and amendment text are required" }, { status: 400 });
    }

    const amendment = await prisma.clinicalNoteAmendment.create({
      data: {
        clinicId: ctx.clinicId,
        clinicalNoteId: note.id,
        authorId: ctx.userId,
        reason: parsed.data.reason.trim(),
        amendmentText: parsed.data.amendmentText.trim(),
      },
      include: {
        author: { select: { id: true, fullName: true } },
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "CLINICAL_NOTE_AMENDMENT",
      resourceType: "ClinicalNoteAmendment",
      resourceId: amendment.id,
      metadata: { clinicalNoteId: note.id, patientId: note.patientId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ amendment }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
